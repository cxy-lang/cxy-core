module.exports = grammar({
  name: "cxy",

  word: ($) => $.identifier,

  externals: ($) => [
    $._block_open,
    $._comptime_expand_open,
    $._comptime_expand_close,
    $._case_dot,
    $._private_minus,
    $._return_end,
  ],

  extras: ($) => [/\s/, $.line_comment, $.block_comment],

  conflicts: ($) => [
    [$._expression, $.struct_expression],
    [$._expression, $.lambda_parameter],
    [$.expression_statement, $.defer_statement],
    [$.type_parameter, $.named_type],
    [$.function_type],
    [$._statement, $._expression],
    [$._condition, $.parenthesized_expression],
    [$.tuple_binding_pattern, $.lambda_parameter],
    [$.tuple_binding_pattern],
  ],

  supertypes: ($) => [$._expression, $._statement, $._type, $._item],

  rules: {
    source_file: ($) => repeat($._item),

    // =========================================================================
    // Top-level items
    // =========================================================================
    _item: ($) =>
      choice(
        $.module_declaration,
        $.package_declaration,
        $.import_declaration,
        $.export_declaration,
        $.attributed_declaration,
        $.comptime_if,
        $.comptime_for,
        $.comptime_const,
        $.cc_directive,
      ),

    cc_directive: ($) =>
      // [@]__cc[:kind] "value"
      seq(
        optional("@"),
        "__cc",
        optional(seq(":", field("kind", $.identifier))),
        field("value", $.string_literal),
      ),

    // Wraps an optional list of @attributes before a top-level declaration
    attributed_declaration: ($) =>
      seq(
        repeat($.attribute_declaration),
        choice(
          $.function_declaration,
          $.expression_function_declaration,
          $.function_signature,
          $.struct_declaration,
          $.class_declaration,
          $.interface_declaration,
          $.enum_declaration,
          $.extend_declaration,
          $.type_declaration,
          $.variable_declaration,
          $.exception_declaration,
          $.macro_declaration,
          $.test_declaration,
        ),
      ),

    // =========================================================================
    // Comments
    // =========================================================================
    line_comment: ($) => token(seq("//", /.*/)),

    block_comment: ($) => token(seq("/*", /[^*]*\*+([^/*][^*]*\*+)*/, "/")),

    // =========================================================================
    // Module, Package & Imports
    // =========================================================================
    module_declaration: ($) => seq("module", field("name", $.identifier)),

    package_declaration: ($) => seq("package", field("name", $.identifier)),

    import_specifier: ($) =>
      seq(
        field("name", $.identifier),
        optional(seq("as", field("alias", $.identifier))),
      ),

    // import [test] (Name [as b] | { a [as b], ... }) from "path"
    // import [test] "path" [as alias] | import plugin "p" as alias
    import_declaration: ($) =>
      seq(
        "import",
        choice(
          seq("plugin", field("path", $.string_literal), "as", field("alias", $.identifier)),
          seq(
            optional("test"),
            choice(
              seq(
                choice(
                  field("symbols", $.import_specifier),
                  seq("{", field("symbols", commaSep1($.import_specifier)), "}"),
                ),
                "from",
                field("path", $.string_literal),
              ),
              seq(
                field("path", $.string_literal),
                optional(seq("as", field("alias", $.identifier))),
              ),
            ),
          ),
        ),
      ),

    // export { Symbol } from "./path.cxy"
    // export "./path.cxy"  (re-export whole module)
    export_declaration: ($) =>
      choice(
        seq("export", field("path", $.string_literal)),
        seq(
          "export",
          "{",
          field("symbols", commaSep1($.import_specifier)),
          "}",
          "from",
          field("path", $.string_literal),
        ),
      ),

    // =========================================================================
    // Attributes
    // =========================================================================
    attribute_declaration: ($) =>
      seq(
        "@",
        choice(seq("[", commaSep1($.attribute_item), "]"), $.attribute_item),
      ),

    attribute_item: ($) =>
      prec.right(
        seq(
          field("name", $.identifier),
          optional(
            seq(
              "(",
              optional(commaSep(choice($.named_argument, $._expression))),
              ")",
            ),
          ),
        ),
      ),

    // =========================================================================
    // Visibility
    // =========================================================================
    visibility_modifier: ($) => prec(1, choice("pub", "extern", "native")),

    // =========================================================================
    // Function Declarations
    // =========================================================================
    // `pub extern func` puts extern after the visibility
    function_modifier: ($) => choice("const", "virtual", "async", "extern"),

    function_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        optional(choice($._private_minus, "-")),
        repeat($.function_modifier),
        "func",
        field("name", choice($.identifier, $.operator_name)),
        optional(field("generics", $.generic_parameters)),
        field("parameters", $.parameter_list),
        optional(seq(":", field("return_type", $._type))),
        field("body", $.block),
      ),

    // func name(...) => expr
    expression_function_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        optional(choice($._private_minus, "-")),
        repeat($.function_modifier),
        "func",
        field("name", choice($.identifier, $.operator_name)),
        optional(field("generics", $.generic_parameters)),
        field("parameters", $.parameter_list),
        optional(seq(":", field("return_type", $._type))),
        "=>",
        field("body", $._expression),
        optional(";"),
      ),

    // extern / interface / virtual method signature without body
    function_signature: ($) =>
      seq(
        optional($.visibility_modifier),
        optional(choice($._private_minus, "-")),
        repeat($.function_modifier),
        "func",
        field("name", choice($.identifier, $.operator_name)),
        optional(field("generics", $.generic_parameters)),
        field("parameters", $.parameter_list),
        optional(seq(":", field("return_type", $._type))),
        optional(";"),
      ),

    // Operator names like `==`, `+`, `<<`, `??`, `in`, `init`, `deinit`, `[]`, `[]=`, `[..]`
    operator_name: ($) =>
      token(
        seq(
          "`",
          choice(
            "==",
            "!=",
            "<=",
            ">=",
            "<<=",
            ">>=",
            "??=",
            "+=",
            "-=",
            "*=",
            "/=",
            "%=",
            "&=",
            "|=",
            "^=",
            "<<",
            ">>",
            "??",
            "!!",
            "..=",
            "..",
            "[]=",
            "[..]",
            "[]",
            "()",
            "&.",
            "<",
            ">",
            "+",
            "-",
            "*",
            "/",
            "%",
            "&",
            "|",
            "^",
            "~",
            "!",
            /[a-zA-Z_][a-zA-Z0-9_]*/,
          ),
          "`",
        ),
      ),

    parameter_list: ($) => seq("(", optional(commaSep($.parameter)), ")"),

    parameter: ($) =>
      seq(
        repeat($.attribute_declaration),
        optional(choice("const", "var")),
        optional("..."),
        field("name", $.identifier),
        optional(seq(":", field("type", $._type))),
        optional(seq("=", field("default", $._expression))),
      ),

    // =========================================================================
    // Struct, Class, Interface & Extend Declarations
    // =========================================================================
    struct_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "struct",
        field("name", $.identifier),
        optional(field("generics", $.generic_parameters)),
        optional(
          choice(
            seq("::", field("interfaces", commaSep1NoTrailing($._type))),
            seq(
              ":",
              field("base", $._type),
              optional(
                seq(
                  choice("::", ":"),
                  field("interfaces", commaSep1NoTrailing($._type)),
                ),
              ),
            ),
          ),
        ),
        field("body", $.struct_body),
      ),

    class_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "class",
        field("name", $.identifier),
        optional(field("generics", $.generic_parameters)),
        optional(
          choice(
            seq("::", field("interfaces", commaSep1NoTrailing($._type))),
            seq(
              ":",
              field("base", $._type),
              optional(
                seq(
                  choice("::", ":"),
                  field("interfaces", commaSep1NoTrailing($._type)),
                ),
              ),
            ),
          ),
        ),
        field("body", $.struct_body),
      ),

    interface_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "interface",
        field("name", $.identifier),
        optional(field("generics", $.generic_parameters)),
        optional(seq(":", field("bases", commaSep1NoTrailing($._type)))),
        field("body", $.struct_body),
      ),

    extend_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "extend",
        optional(field("generics", $.generic_parameters)),
        field("target", $._type),
        field("body", $.struct_body),
      ),

    struct_body: ($) => seq("{", repeat($.struct_member), "}"),

    struct_member: ($) =>
      choice(
        $.attributed_struct_member,
        $.struct_comptime_if,
        $.struct_comptime_for,
        $.comptime_const,
        $.expression_member,
        $.comptime_block,
      ),

    // @comptime { stmts }: checks run when the type is instantiated
    comptime_block: ($) => seq("@", "comptime", field("body", $.block)),

    // name!(...), a.b!(...), plugin::action(...) as a member (compiler: ExprMember)
    expression_member: ($) =>
      seq(
        repeat($.attribute_declaration),
        choice(
          alias($.member_macro, $.macro_invocation),
          alias($.member_plugin_action, $.plugin_action_expression),
        ),
        optional(";"),
      ),

    member_macro: ($) =>
      prec.right(
        seq(
          field("name", $._member_path),
          "!",
          optional(field("arguments", $.argument_list)),
          optional(field("block", $.block)),
        ),
      ),

    member_plugin_action: ($) =>
      prec.right(
        seq(
          field("object", $._member_path),
          "::",
          field("action", $.identifier),
          optional("!"),
          optional(field("arguments", $.argument_list)),
        ),
      ),

    _member_path: ($) => choice($.identifier, alias($.member_path, $.field_expression)),

    member_path: ($) =>
      seq(field("object", $._member_path), ".", field("field", $.identifier)),

    attributed_struct_member: ($) =>
      seq(
        repeat($.attribute_declaration),
        choice(
          $.function_declaration,
          $.expression_function_declaration,
          $.function_signature,
          $.field_declaration,
          $.type_alias_member,
          $.annotation_member,
        ),
      ),

    struct_comptime_if: ($) =>
      prec.right(
        seq(
          choice("#if", "##if"),
          choice(
            seq("(", field("condition", $._expression), ")"),
            seq(field("condition", $._expression), $._block_open),
          ),
          field("consequence", $.struct_body),
          optional(
            seq(
              "else",
              field(
                "alternative",
                choice($.struct_body, $.struct_comptime_if),
              ),
            ),
          ),
        ),
      ),

    struct_comptime_for: ($) =>
      seq(
        "#for",
        "(",
        optional(choice("const", "var")),
        field("variable", $.identifier),
        optional(seq(",", field("index", $.identifier))),
        choice(":", "in"),
        field("iterable", $._expression),
        optional(seq(",", field("condition", $._expression))),
        ")",
        field("body", $.struct_body),
      ),

    field_declaration: ($) =>
      seq(
        optional(choice($._private_minus, "-")),
        field("name", $.identifier),
        choice(
          seq(
            ":",
            optional(seq(field("bits", $.integer_literal), ":")),
            field("type", $._type),
            optional(seq("=", field("default", $._expression))),
          ),
          seq("=", field("default", $._expression)),
        ),
        optional(choice(";", ",")),
      ),

    // type elementType = T; inside struct/class
    type_alias_member: ($) =>
      seq(
        optional($.visibility_modifier),
        "type",
        field("name", $.identifier),
        "=",
        field("type", $._type),
        optional(";"),
      ),

    // `name: an annotation (compiler: Annotation, MemberExpr attr)
    annotation_name: ($) => token(seq("`", /[a-zA-Z_][a-zA-Z0-9_]*/)),

    // `noComparator = true; backtick-prefixed annotation inside struct/class
    annotation_member: ($) =>
      seq(
        field("name", $.annotation_name),
        "=",
        field("value", $._expression),
        optional(";"),
      ),

    // =========================================================================
    // Enum Declarations (plain integer enums & named payload ADT enums)
    // =========================================================================
    enum_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "enum",
        field("name", $.identifier),
        optional(field("generics", $.generic_parameters)),
        optional(seq(":", field("backing_type", $._type))),
        optional(seq("::", field("interfaces", commaSep1NoTrailing($._type)))),
        field("body", $.enum_body),
      ),

    enum_body: ($) => seq("{", repeat($.enum_member), "}"),

    enum_member: ($) =>
      seq(
        repeat($.attribute_declaration),
        choice(
          $.function_declaration,
          $.expression_function_declaration,
          seq($.enum_variant, optional(choice(",", ";"))),
          $.comptime_if,
          $.comptime_for,
        ),
      ),

    enum_variant: ($) =>
      seq(
        field("name", $.identifier),
        optional(
          choice(
            seq("=", field("value", $._expression)),
            field("payload", $.enum_variant_payload),
          ),
        ),
      ),

    enum_variant_payload: ($) =>
      seq("(", optional(commaSep1($.enum_variant_field)), ")"),

    enum_variant_field: ($) =>
      choice(
        seq(
          field("name", $.identifier),
          ":",
          field("type", $._type),
          optional(seq("=", field("default", $._expression))),
        ),
        field("type", $._type),
      ),

    // =========================================================================
    // Type Declaration
    // =========================================================================
    type_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "type",
        field("name", $.identifier),
        optional(field("generics", $.generic_parameters)),
        "=",
        field("type", $._type),
        optional(";"),
      ),

    // =========================================================================
    // Exception Declaration
    // =========================================================================
    exception_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "exception",
        field("name", $.identifier),
        optional(field("generics", $.generic_parameters)),
        optional(seq(":", field("base", $._type))),
        "(",
        optional(commaSep($.parameter)),
        ")",
        choice(
          seq("=>", field("message", $._expression)),
          field("body", $.block),
        ),
      ),

    // =========================================================================
    // Variable Declaration (including tuple & struct destructuring)
    // =========================================================================
    variable_declaration: ($) =>
      prec.right(seq(
        optional($.visibility_modifier),
        choice("var", "const"),
        choice(
          seq(
            field("name", $.identifier),
            optional(seq(":", field("type", $._type))),
          ),
          field("pattern", $.tuple_binding_pattern),
          field("pattern", $.struct_binding_pattern),
        ),
        optional(seq("=", field("value", $._expression))),
        optional(";"),
      )),

    tuple_binding_pattern: ($) =>
      choice(
        seq(
          $.identifier,
          repeat1(seq(",", $.identifier)),
        ),
        seq(
          "(",
          commaSep2(seq(optional(choice("const", "var")), $.identifier)),
          ")",
        ),
      ),

    struct_binding_pattern: ($) =>
      seq(
        optional(field("type", choice($.identifier, $.generic_type))),
        "{",
        commaSep1($.struct_binding_field),
        "}",
      ),

    struct_binding_field: ($) =>
      choice(
        seq(field("name", $.identifier), ":", field("binding", $.identifier)),
        seq("&&", field("name", $.identifier)),
        field("name", $.identifier),
      ),

    // =========================================================================
    // Macro Declaration
    // =========================================================================
    macro_declaration: ($) =>
      seq(
        optional($.visibility_modifier),
        "macro",
        field("name", $.identifier),
        optional(field("parameters", $.macro_parameter_list)),
        // = expr | ( stmts ) | stmt   (compiler: macroDecl)
        choice(
          seq("=", field("body", $._expression)),
          field("body", alias($.macro_statement_list, $.block)),
          seq(field("body", choice($.block, $._expression)), optional(";")),
        ),
      ),

    // `macro X(a) ()`: an empty body. The compiler reads `( stmts )` after the
    // name as a statement list; only the empty form is taken here, as the
    // general one collides with lambdas and parenthesised expressions.
    macro_statement_list: ($) => prec(-1, seq("(", ")")),

    macro_parameter_list: ($) => prec(1, seq("(", commaSep($.macro_parameter), ")")),

    macro_parameter: ($) => prec(2, seq(optional("..."), $.identifier)),

    // =========================================================================
    // Test Declaration
    // =========================================================================
    test_declaration: ($) =>
      choice(
        seq("test", field("name", $.string_literal), field("body", $.block)),
        seq("test", field("body", $.test_block)),
      ),

    test_block: ($) => seq("{", repeat($._statement), "}"),

    // =========================================================================
    // Generic Parameters
    // =========================================================================
    generic_parameters: ($) => seq("[", commaSep1($.type_parameter), "]"),

    type_parameter: ($) =>
      seq(
        optional("..."),
        field("name", $.identifier),
        optional(seq(":", field("bound", $._type))),
        optional(seq("=", field("default", $._type))),
      ),

    // [T, 16, ...Ts], [] (compiler: GenericArgList)
    generic_arguments: ($) =>
      seq(
        "[",
        commaSep(choice(seq("...", $._type), $._type, $.integer_literal, $.string_literal, $.boolean_literal)),
        "]",
      ),

    // =========================================================================
    // Types
    // =========================================================================
    _type: ($) =>
      choice(
        $.primitive_type,
        $.named_type, // identifier (possibly generic)
        $.qualified_type, // mod.Type or mod.Type[T]
        $.generic_type, // Ident[T, U]
        $.array_type, // [T] or [T, N]
        $.pointer_type, // ^T or ^const T
        $.reference_type, // &T or &const T
        $.optional_type, // T?
        $.union_type, // T | U
        $.tuple_type, // (T, U)
        $.anon_struct_type, // { a: i32, b: string }
        $.function_type, // func(params) -> RetType
        $.error_type, // !T
        $.const_type, // const T
        $.weak_type, // @weak T
        alias($.macro_type, $.macro_invocation), // typeof!(x), EX!
        $.comptime_expand, // #{base_of!(#T)}
        $.tuple_transform_type, // `T as M, i => X, cond`
      ),

    // `T as M[, i] => X[, cond]`  (compiler: xformType)
    tuple_transform_type: ($) =>
      seq(
        "`",
        field("source", $._type),
        "as",
        field("member", $.identifier),
        optional(seq(",", field("index", $.identifier))),
        "=>",
        field("transform", $._type),
        optional(seq(",", field("condition", $._expression))),
        "`",
      ),

    primitive_type: ($) =>
      choice(
        "void",
        "bool",
        "char",
        "wchar",
        "string",
        "__string",
        "i8",
        "i16",
        "i32",
        "i64",
        "i128",
        "u8",
        "u16",
        "u32",
        "u64",
        "u128",
        "f32",
        "f64",
        "auto",
        "never",
        "This",
      ),

    named_type: ($) => $.identifier,

    qualified_type: ($) =>
      prec.left(
        2,
        seq(
          // a.b, a.B[T], A[T].B (compiler: PathExpr segments)
          field("module", choice($.identifier, $.generic_type, $.qualified_type)),
          ".",
          field("name", choice($.generic_type, $.identifier)),
        ),
      ),

    generic_type: ($) =>
      prec(
        1,
        seq(
          field("name", $.identifier),
          field("arguments", $.generic_arguments),
        ),
      ),

    array_type: ($) =>
      seq(
        "[",
        field("element", $._type),
        optional(seq(",", field("size", $._expression))),
        "]",
      ),

    pointer_type: ($) => seq("^", optional("const"), field("pointee", $._type)),

    // name!(args) in a type position (compiler: path, MacroCallExpr)
    macro_type: ($) =>
      prec.right(
        1,
        seq(field("name", $.identifier), "!", optional(field("arguments", $.argument_list))),
      ),

    // @weak T  (compiler: WeakType)
    weak_type: ($) => prec.right(3, seq("@", "weak", field("inner", $._type))),

    // const T  (compiler: ConstType)
    const_type: ($) => prec.right(3, seq("const", field("inner", $._type))),

    reference_type: ($) =>
      seq("&", optional("const"), field("referenced", $._type)),

    optional_type: ($) => prec.left(2, seq(field("inner", $._type), "?")),

    union_type: ($) => prec.right(1, seq($._type, "|", $._type)),

    // (A, B), (A,)
    tuple_type: ($) => seq("(", choice(commaSep2($._type), seq($._type, ",")), ")"),

    anon_struct_type: ($) =>
      seq(
        "{",
        commaSep1(seq(field("name", $.identifier), ":", field("type", $._type))),
        "}",
      ),

    function_type: ($) =>
      seq(
        optional("const"),
        "func",
        "(",
        optional(commaSep($.function_type_param)),
        ")",
        optional(seq(choice("->", ":"), field("return_type", $._type))),
      ),

    function_type_param: ($) =>
      seq(optional("..."), optional(seq($.identifier, ":")), $._type),

    error_type: ($) => seq("!", field("inner", $._type)),

    // =========================================================================
    // Statements
    // =========================================================================
    // @attr stmt: attributes may prefix any statement (compiler: statement)
    attributed_statement: ($) =>
      prec.right(seq($.attribute_declaration, field("statement", $._statement))),

    // Declarations inside function and test bodies (compiler: statement
    // falls back to a declaration)
    _local_declaration: ($) =>
      choice(
        $.import_declaration,
        $.function_declaration,
        $.expression_function_declaration,
        $.struct_declaration,
        $.class_declaration,
        $.interface_declaration,
        $.enum_declaration,
        $.extend_declaration,
        $.type_declaration,
        $.exception_declaration,
        $.macro_declaration,
        $.test_declaration,
      ),

    // asm("template" : outs : ins : clobbers : flags)  (compiler: asmStmt)
    asm_statement: ($) =>
      seq(
        "asm",
        "(",
        field("template", $.string_literal),
        optional(
          seq(
            ":",
            optional(field("outputs", commaSep1($.asm_operand))),
            optional(
              seq(
                ":",
                optional(field("inputs", commaSep1($.asm_operand))),
                optional(
                  seq(
                    ":",
                    optional(field("clobbers", commaSep1($.string_literal))),
                    optional(seq(":", optional(field("flags", commaSep1($.string_literal))))),
                  ),
                ),
              ),
            ),
          ),
        ),
        ")",
        optional(";"),
      ),

    asm_operand: ($) =>
      seq(field("constraint", $.string_literal), "(", field("value", $._expression), ")"),

    _statement: ($) =>
      choice(
        $.attributed_statement,
        $.asm_statement,
        $._local_declaration,
        $.variable_declaration,
        $.expression_statement,
        $.if_statement,
        $.while_statement,
        $.for_statement,
        $.labeled_statement,
        $.match_statement,
        $.switch_statement,
        $.return_statement,
        $.yield_statement,
        $.raise_statement,
        $.break_statement,
        $.continue_statement,
        $.defer_statement,
        $.delete_statement,
        $.block,
        alias($.statement_comptime_if, $.comptime_if),
        $.comptime_for,
        $.comptime_const,
        $.cc_directive,
      ),

    expression_statement: ($) => seq($._expression, optional(";")),

    label: ($) => token(seq("'", /[a-zA-Z_][a-zA-Z0-9_]*/)),

    labeled_statement: ($) =>
      seq(
        field("label", $.label),
        ":",
        choice($.while_statement, $.for_statement),
      ),

    condition_binding: ($) =>
      seq(
        choice("var", "const"),
        choice(
          seq(
            field("name", $.identifier),
            optional(seq(":", field("type", $._type))),
          ),
          field("pattern", $.tuple_binding_pattern),
          field("pattern", $.struct_binding_pattern),
        ),
        "=",
        field("value", $._expression),
      ),

    _condition: ($) => choice($.condition_binding, $._expression),

    if_statement: ($) =>
      prec.right(
        2,
        prec.dynamic(
          2,
          seq(
            "if",
            choice(
              seq(
                "(",
                field("condition", $._condition),
                ")",
                field("consequence", $._statement),
              ),
              seq(
                field("condition", $._condition),
                $._block_open,
                field("consequence", $.block),
              ),
            ),
            optional(seq("else", field("alternative", $._statement))),
          ),
        ),
      ),

    if_expression: ($) =>
      prec.right(
        -1,
        prec.dynamic(
          -1,
          seq(
            "if",
            choice(
              seq("(", field("condition", $._condition), ")"),
              seq(field("condition", $._condition), $._block_open),
            ),
            field("consequence", $.block),
            "else",
            field("alternative", choice($.block, $.if_expression)),
          ),
        ),
      ),

    while_statement: ($) =>
      prec.dynamic(
        1,
        seq(
          "while",
          choice(
            field("body", $.block),
            seq("(", field("condition", $._condition), ")", choice(field("body", $._statement), ";")),
            seq(field("condition", $._condition), $._block_open, field("body", $.block)),
          ),
        ),
      ),

    for_binding: ($) =>
      choice(
        field("variable", $.identifier),
        $.tuple_binding_pattern,
        $.struct_binding_pattern,
      ),

    for_statement: ($) =>
      prec.dynamic(
        1,
        seq(
          "for",
          choice(
            seq(
              "(",
              optional(choice("const", "var")),
              $.for_binding,
              choice(":", "in"),
              field("iterable", $._expression),
              optional(seq(",", field("condition", $._expression))),
              ")",
              choice(field("body", $._statement), ";"),
            ),
            seq(
              optional(choice("const", "var")),
              $.for_binding,
              choice(":", "in"),
              field("iterable", $._expression),
              optional(seq(",", field("condition", $._expression))),
              $._block_open,
              field("body", $.block),
            ),
          ),
        ),
      ),

    match_statement: ($) =>
      prec.dynamic(
        1,
        seq(
          "match",
          choice(
            seq("(", field("value", $._expression), ")"),
            seq(field("value", $._expression), $._block_open),
          ),
          field("body", $.match_body),
        ),
      ),

    match_body: ($) =>
      seq(
        "{",
        repeat(
          choice(
            $.match_case,
            $.match_comptime_if,
            $.match_comptime_for,
            $.comptime_const,
          ),
        ),
        "}",
      ),

    match_comptime_if: ($) =>
      prec.right(
        seq(
          choice("#if", "##if"),
          choice(
            seq("(", field("condition", $._expression), ")"),
            seq(field("condition", $._expression), $._block_open),
          ),
          field("consequence", $.match_body),
          optional(
            seq(
              "else",
              field("alternative", choice($.match_body, $.match_comptime_if)),
            ),
          ),
        ),
      ),

    match_comptime_for: ($) =>
      seq(
        "#for",
        "(",
        optional(choice("const", "var")),
        field("variable", $.identifier),
        optional(seq(",", field("index", $.identifier))),
        choice(":", "in"),
        field("iterable", $._expression),
        ")",
        field("body", $.match_body),
      ),

    match_case: ($) =>
      choice(
        prec.right(seq(
          // `case` keyword is optional; `else`, `default`, and `...` are catch-alls
          choice(
            seq(
              optional("case"),
              commaSep1(
                choice(
                  $.enum_pattern,
                  seq(
                    field("pattern", $._type),
                    optional(seq("as", field("binding", $.identifier))),
                  ),
                ),
              ),
            ),
            "else",
            "default",
            "...",
          ),
          "=>",
          // an empty arm (`default =>` then `}` or the next arm) has no body
          optional(seq(field("body", $._statement), optional(","))),
        )),
        // `case T as x { }`: a block arm needs no `=>`
        seq(
          optional("case"),
          field("pattern", $._type),
          "as",
          field("binding", $.identifier),
          field("body", $.block),
        ),
      ),

    enum_pattern: ($) =>
      seq(
        choice(
          seq(optional($._case_dot), "."),
          seq(field("enum_type", choice($.identifier, $.generic_type)), "."),
        ),
        field("variant", choice($.identifier, $.comptime_expand)),
        optional(seq("(", optional(commaSep1($.enum_pattern_arg)), ")")),
      ),

    enum_pattern_arg: ($) =>
      choice(
        seq(field("field", $.identifier), ":", field("binding", $.identifier)),
        field("binding", $.identifier),
      ),

    switch_statement: ($) =>
      prec.dynamic(
        1,
        seq(
          "switch",
          choice(
            seq("(", field("value", $._expression), ")"),
            seq(field("value", $._expression), $._block_open),
          ),
          field("body", $.switch_body),
        ),
      ),

    switch_body: ($) =>
      seq(
        "{",
        repeat(
          choice(
            $.switch_case,
            $.switch_comptime_if,
            $.switch_comptime_for,
            $.comptime_const,
          ),
        ),
        "}",
      ),

    switch_comptime_if: ($) =>
      prec.right(
        seq(
          choice("#if", "##if"),
          choice(
            seq("(", field("condition", $._expression), ")"),
            seq(field("condition", $._expression), $._block_open),
          ),
          field("consequence", $.switch_body),
          optional(
            seq(
              "else",
              field(
                "alternative",
                choice($.switch_body, $.switch_comptime_if),
              ),
            ),
          ),
        ),
      ),

    switch_comptime_for: ($) =>
      seq(
        "#for",
        "(",
        optional(choice("const", "var")),
        field("variable", $.identifier),
        optional(seq(",", field("index", $.identifier))),
        choice(":", "in"),
        field("iterable", $._expression),
        optional(seq(",", field("condition", $._expression))),
        ")",
        field("body", $.switch_body),
      ),

    switch_case: ($) =>
      prec.right(seq(
        // `case` keyword is optional; `default` and `...` are catch-alls
        choice(
          seq(
            optional("case"),
            commaSep1(choice(seq($._case_dot, $._expression), $._expression)),
          ),
          "default",
          "...",
        ),
        "=>",
        // an empty arm (`default =>` then `}` or the next arm) has no body
        optional(seq($._statement, optional(","))),
      )),

    // `return` then `if` on a later line ends the return: the scanner emits
    // _return_end there (compiler: statement, KwReturn)
    return_statement: ($) =>
      prec.right(seq("return", choice($._return_end, optional($._expression)), optional(";"))),

    yield_statement: ($) =>
      prec.right(seq("yield", optional($._expression), optional(";"))),

    raise_statement: ($) =>
      prec.right(seq("raise", optional($._expression), optional(";"))),

    break_statement: ($) =>
      prec.right(seq("break", optional(field("label", $.label)), optional(";"))),

    continue_statement: ($) =>
      prec.right(
        seq("continue", optional(field("label", $.label)), optional(";")),
      ),

    defer_statement: ($) =>
      seq(
        choice("defer", "defer!"),
        choice($._statement, seq($._expression, optional(";"))),
      ),

    delete_statement: ($) => seq("delete", $._expression, optional(";")),

    block: ($) => seq("{", repeat($._statement), "}"),

    // =========================================================================
    // Compile-time constructs
    // =========================================================================
    comptime_if: ($) =>
      prec.right(
        seq(
          choice("#if", "##if"),
          choice(
            seq("(", field("condition", $._expression), ")"),
            seq(field("condition", $._expression), $._block_open),
          ),
          field("consequence", alias($.item_block, $.block)),
          optional(
            seq("else", field("alternative", choice(alias($.item_block, $.block), $.comptime_if))),
          ),
        ),
      ),

    // #if in a function body: branches are statements (compiler: statement
    // with a `#` prefix, then ifStmt)

    // { items } : the body of a top-level #if (compiler: top-level `#` + if)
    item_block: ($) => seq("{", repeat($._item), "}"),

    statement_comptime_if: ($) =>
      prec.right(
        seq(
          "#if",
          choice(
            seq("(", field("condition", $._condition), ")", field("consequence", $._statement)),
            seq(field("condition", $._expression), $._block_open, field("consequence", $.block)),
          ),
          optional(seq("else", field("alternative", $._statement))),
        ),
      ),

    // #for: a for statement run at compile time (compiler: `#` + forStmt)
    comptime_for: ($) =>
      seq(
        "#for",
        choice(
          seq(
            "(",
            optional(choice("const", "var")),
            $.for_binding,
            choice(":", "in"),
            field("iterable", $._expression),
            optional(seq(",", field("condition", $._expression))),
            ")",
            choice(field("body", $._statement), ";"),
          ),
          seq(
            optional(choice("const", "var")),
            $.for_binding,
            choice(":", "in"),
            field("iterable", $._expression),
            optional(seq(",", field("condition", $._expression))),
            $._block_open,
            field("body", $.block),
          ),
        ),
      ),

    comptime_const: ($) =>
      seq(
        "#const",
        field("name", $.identifier),
        optional(seq(":", field("type", $._type))),
        "=",
        field("value", $._expression),
        optional(";"),
      ),

    // =========================================================================
    // Expressions
    // =========================================================================
    _expression: ($) =>
      choice(
        $.identifier,
        $.generic_type, // for constructor calls like HashMap[String, i32]()
        $.literal,
        $.tuple_expression,
        $.binary_expression,
        $.coalesce_expression,
        $.unary_expression,
        $.assignment_expression,
        $.call_expression,
        $.field_expression,
        $.optional_field_expression,
        $.pointer_field_expression,
        $.generic_expression,
        $.optional_index_expression,
        $.pointer_index_expression,
        $.implicit_member_expression,
        $.struct_expression,
        $.anonymous_struct_expression,
        $.array_expression,
        $.parenthesized_expression,
        $.cast_expression,
        $.unsafe_cast_expression,
        $.c_cast_expression,
        $.ptrof_expression,
        $.comptime_expand,
        $.macro_invocation,
        $.plugin_action_expression,
        $.lambda_expression,
        $.iterator_expression,
        $.string_interpolation,
        $.catch_expression,
        $.range_expression,
        $.if_expression, // expression `if`
        $.match_statement, // expression `match`
        $.switch_statement, // expression `switch`
        $.copy_expression,
        $.launch_expression,
        $.async_expression,
        $.async_task_expression,
        $.is_expression,
        $.typeinfo_expression,
        $.tuple_transform_expression,
        $.ternary_expression,
        $.defined_expression,
        $.symbol_expression,
        $.spread_expression,
      ),

    // ...xs, ...&&args  (compiler: SpreadExpr)
    spread_expression: ($) => prec.right(12, seq("...", field("value", $._expression))),

    // :name  (compiler: SymbolExpr)
    symbol_expression: ($) => seq(":", field("name", $.identifier)),

    // -------------------------------------------------------------------------
    // Literals
    // -------------------------------------------------------------------------
    literal: ($) =>
      choice(
        $.integer_literal,
        $.float_literal,
        $.raw_string_literal,
        $.string_literal,
        $.char_literal,
        $.boolean_literal,
        $.null_literal,
        $.this_literal,
        $.super_literal,
      ),

    // Typed literals: 10`i32, 3.14`f32, 'a'`char, 16`u64
    integer_literal: ($) =>
      token(
        seq(
          choice(/\d+/, /0x[0-9a-fA-F]+/, /0b[01]+/, /0o[0-7]+/),
          optional(seq("`", /[a-zA-Z_][a-zA-Z0-9_]*/)),
        ),
      ),

    float_literal: ($) =>
      token(
        seq(
          /\d+\.\d+([eE][+-]?\d+)?/,
          optional(seq("`", /[a-zA-Z_][a-zA-Z0-9_]*/)),
        ),
      ),

    raw_string_literal: ($) =>
      choice(
        token(seq('r"""', repeat(choice(/[^"]/, /"[^"]/, /""[^"]/)), '"""')),
        token(seq('r###"', repeat(choice(/[^"]/, /"[^#]/, /"#[^#]/, /"##[^#]/)), '"###')),
        token(seq('r##"', repeat(choice(/[^"]/, /"[^#]/, /"#[^#]/)), '"##')),
        token(seq('r#"', repeat(choice(/[^"]/, /"[^#]/)), '"#')),
        token(seq('r"', repeat(/[^"\n]/), '"')),
      ),

    string_literal: ($) =>
      choice(
        // Multiline string with triple quotes (must come first to match greedily)
        token(seq('"""', repeat(choice(/[^"]/, /"[^"]/, /""[^"]/)), '"""')),
        // Single-line string
        token(seq('"', repeat(choice(/[^"\\\n]/, /\\./)), '"')),
      ),

    char_literal: ($) =>
      token(
        seq(
          "'",
          // 'a', '\n', '\x1b', '\u2500', '\''
          choice(/[^'\\\n]/, /\\[^\n][^'\n]*/),
          "'",
          optional(seq("`", /[a-zA-Z_][a-zA-Z0-9_]*/)),
        ),
      ),

    boolean_literal: ($) => choice("true", "false"),
    null_literal: ($) => "null",
    this_literal: ($) => "this",
    super_literal: ($) => "super",

    // -------------------------------------------------------------------------
    // Operators / compound expressions
    // -------------------------------------------------------------------------
    binary_expression: ($) =>
      choice(
        prec.left(1, seq($._expression, "||", $._expression)),
        prec.left(2, seq($._expression, "&&", $._expression)),
        prec.left(3, seq($._expression, "|", $._expression)),
        prec.left(4, seq($._expression, "^", $._expression)),
        prec.left(5, seq($._expression, "&", $._expression)),
        prec.left(
          6,
          seq($._expression, choice("==", "!=", "in", "!in"), $._expression),
        ),
        prec.left(
          7,
          seq($._expression, choice("<", ">", "<=", ">="), $._expression),
        ),
        prec.left(8, seq($._expression, choice("<<", ">>"), $._expression)),
        prec.left(9, seq($._expression, choice("+", "-"), $._expression)),
        prec.left(10, seq($._expression, choice("*", "/", "%"), $._expression)),
      ),

    // Null-coalescing: `opt ?? default`, `opt ?? return ...`, `opt ?? break`, `opt ?? continue`, `opt ?? raise ...`
    coalesce_expression: ($) =>
      prec.right(
        1,
        seq(
          field("left", $._expression),
          "??",
          field(
            "right",
            choice(
              $.return_statement,
              $.break_statement,
              $.continue_statement,
              $.raise_statement,
              $._expression,
            ),
          ),
        ),
      ),

    unary_expression: ($) =>
      choice(
        prec.right(12, seq("!", $._expression)),
        prec.right(12, seq("-", $._expression)),
        prec.right(12, seq("+", $._expression)),
        prec.right(12, seq("~", $._expression)),
        prec.right(12, seq("*", $._expression)), // deref
        prec.right(12, seq("&", $._expression)), // address-of
        prec.right(12, seq("++", $._expression)), // prefix ++
        prec.right(12, seq("--", $._expression)), // prefix --
        prec.left(13, seq($._expression, "++")), // postfix ++
        prec.left(13, seq($._expression, "--")), // postfix --
        prec.right(12, seq("&&", $._expression)), // move / double-ref
      ),

    assignment_expression: ($) =>
      prec.right(
        0,
        seq(
          field("left", $._expression),
          field(
            "operator",
            choice(
              "=",
              "+=",
              "-=",
              "*=",
              "/=",
              "%=",
              "&=",
              "|=",
              "^=",
              "<<=",
              ">>=",
              "??=",
            ),
          ),
          field("right", $._expression),
        ),
      ),

    call_expression: ($) =>
      prec.left(
        14,
        seq(
          field("function", $._expression),
          field("arguments", $.argument_list),
        ),
      ),

    argument_list: ($) =>
      seq(
        "(",
        optional(commaSep(choice($.named_argument, $._expression, $.attributed_expression))),
        ")",
      ),

    // @attr expr: an attribute before an argument, e.g. zero!(@forced ptrof fn)
    // (compiler: AttributedExpr). Only in call and macro arguments, where a
    // statement cannot appear.
    attributed_expression: ($) =>
      prec.right(seq(repeat1($.attribute_declaration), field("expression", $._expression))),

    named_argument: ($) =>
      seq(field("name", $.identifier), ":", field("value", $._expression)),

    field_expression: ($) =>
      prec.left(
        14,
        seq(
          field("object", $._expression),
          ".",
          field(
            "field",
            choice(
              $.identifier,
              $.operator_name,
              $.annotation_name, // T.`isVector
              $.comptime_expand,
              $.integer_literal,
            ),
          ),
        ),
      ),

    // ?. optional chaining
    optional_field_expression: ($) =>
      prec.left(
        14,
        seq(
          field("object", $._expression),
          "?.",
          field("field", choice($.identifier, $.comptime_expand)),
        ),
      ),

    // &. dereference-and-access
    pointer_field_expression: ($) =>
      prec.left(
        14,
        seq(field("object", $._expression), "&.", field("field", $.identifier)),
      ),

    // x[T, U]: `[` after an expression is always generic arguments; indexing
    // is `.[` (compiler: PathSegment genericArgs)
    generic_expression: ($) =>
      prec.left(
        14,
        seq(field("object", $._expression), field("arguments", $.generic_arguments)),
      ),

    // opt?.[index] optional indexing
    optional_index_expression: ($) =>
      prec.left(
        14,
        seq(
          field("object", $._expression),
          "?.[",
          field("index", $._expression),
          "]",
        ),
      ),

    // ptr.[index] pointer indexing
    pointer_index_expression: ($) =>
      prec.left(
        14,
        seq(
          field("object", $._expression),
          ".[",
          field("index", $._expression),
          "]",
        ),
      ),

    // .Variant or .#{V.name} enum shorthand
    implicit_member_expression: ($) =>
      prec.right(
        14,
        seq(".", field("name", choice($.identifier, $.comptime_expand))),
      ),

    struct_expression: ($) =>
      prec.dynamic(
        -1,
        seq(
          field("name", choice($.identifier, $.generic_type, $.field_expression)),
          "{",
          optional(commaSep($.field_initializer)),
          "}",
        ),
      ),

    // { name: value, ... }  (compiler: maybeAnonymousStruct, `{` then `name :`)
    anonymous_struct_expression: ($) =>
      choice(
        prec(-1, seq("{", "}")),
        seq(
          "{",
          alias($.named_field_initializer, $.field_initializer),
          repeat(seq(",", $.field_initializer)),
          optional(","),
          "}",
        ),
      ),

    named_field_initializer: ($) =>
      prec(1, seq(field("name", $.identifier), ":", field("value", $._expression))),

    field_initializer: ($) =>
      choice(
        seq(field("name", $.identifier), ":", field("value", $._expression)),
        seq("...", field("base", $._expression)),
        seq("&&", field("name", $.identifier)),
        field("name", $.identifier),
      ),

    array_expression: ($) => seq("[", optional(commaSep($._expression)), "]"),

    tuple_expression: ($) => seq("(", commaSep2($._expression), ")"),

    // (e), and ({ stmts }) a block used as a value (compiler: primary `{`)
    parenthesized_expression: ($) => seq("(", choice($._expression, $.block), ")"),

    // expr as Type
    cast_expression: ($) =>
      prec.left(
        11,
        // x as T, x !as T  (compiler: CastExpr)
        seq(field("expression", $._expression), optional("!"), "as", field("type", $._type)),
      ),

    // expr !: Type  (unsafe cast)
    unsafe_cast_expression: ($) =>
      prec.left(
        11,
        seq(field("expression", $._expression), "!:", field("type", $._type)),
      ),

    // <Type>expr  (C-style cast)
    c_cast_expression: ($) =>
      prec.right(
        12,
        seq(
          "<",
          field("type", $._type),
          ">",
          field("expression", $._expression),
        ),
      ),

    // ptrof expr
    ptrof_expression: ($) => prec.right(12, seq("ptrof", $._expression)),

    // #{expr} compile-time expansion — uses external scanner tokens for unambiguous { } pairing
    comptime_expand: ($) =>
      seq($._comptime_expand_open, $._expression, $._comptime_expand_close),

    // name!(...) or name! macro invocation
    macro_invocation: ($) =>
      prec.left(
        14,
        seq(
          field("name", choice($.identifier, $.field_expression)),
          "!",
          optional(
            choice(
              field("arguments", $.argument_list),
              seq("(", "#", $.identifier, ")"), // typeof!( #T )
              seq("(", "#", $.identifier, ",", commaSep($._expression), ")"),
            ),
          ),
        ),
      ),

    // base::action[!][(args)]   e.g. cxyml::render("..."), regex::compile(p)
    plugin_action_expression: ($) =>
      prec.left(
        14,
        seq(
          field("object", $._expression),
          "::",
          field("action", $.identifier),
          optional("!"),
          optional(field("arguments", $.argument_list)),
        ),
      ),

    // iterator[RetTy](init: name, ...) { `()` => { ... } }
    iterator_expression: ($) =>
      seq(
        "iterator",
        optional(field("generics", $.generic_arguments)),
        // (x, &&v: name, 0.i64: i)  (compiler: iteratorArg)
        optional(seq("(", commaSep($.iterator_argument), ")")),
        "{",
        repeat(
          seq(
            choice($.operator_name, $.identifier),
            optional($.parameter_list),
            "=>",
            choice($.block, $._expression),
            optional(choice(";", ",")),
          ),
        ),
        "}",
      ),

    iterator_argument: ($) =>
      seq(field("value", $._expression), optional(seq(":", field("name", $.identifier)))),

    // |captures| (params): RetType => expr
    lambda_expression: ($) =>
      prec.right(
        0,
        seq(
          optional($.closure_capture_list),
          field("parameters", $.lambda_parameter_list),
          optional(seq(":", field("return_type", $._type))),
          "=>",
          field("body", choice($.block, $._expression)),
        ),
      ),

    closure_capture_list: ($) =>
      seq(
        "|",
        commaSep1($.closure_capture),
        "|",
      ),

    // x, &x, &&x, &this, name: value   (compiler: captureList)
    closure_capture: ($) =>
      prec(
        4,
        seq(
          optional(choice("&&", "&", "const")),
          field("name", choice($.identifier, $.this_literal)),
          optional(seq(":", field("value", $._expression))),
        ),
      ),

    lambda_parameter_list: ($) =>
      seq("(", optional(commaSep($.lambda_parameter)), ")"),

    lambda_parameter: ($) =>
      seq(
        repeat($.attribute_declaration),
        optional(choice("const", "var")),
        field("name", $.identifier),
        optional(seq(":", field("type", $._type))),
      ),

    // f"text {expr} more" and f"""multiline {expr}"""
    string_interpolation: ($) =>
      choice(
        seq(
          token('f"""'),
          repeat(
            choice(
              token.immediate("{{"),
              token.immediate("}}"),
              token.immediate(/[^"{\\]+/),
              token.immediate(/\\./),
              token.immediate(/"[^"]/),
              token.immediate(/""[^"]/),
              seq("{", $._expression, "}"),
            ),
          ),
          token.immediate('"""'),
        ),
        seq(
          token('f"'),
          repeat(
            choice(
              token.immediate("{{"),
              token.immediate("}}"),
              token.immediate(/[^"{\\]+/),
              token.immediate(/\\./),
              seq("{", $._expression, "}"),
            ),
          ),
          token.immediate('"'),
        ),
      ),

    // expr catch { ... } / { ... } catch { ... } / expr catch match { ... }
    catch_expression: ($) =>
      prec.left(
        0,
        seq(
          field("expression", choice($.block, $._expression)),
          choice(
            seq(
              "catch",
              optional(seq("as", field("binding", $.identifier))),
              field(
                "handler",
                choice(
                  $.block,
                  "discard",
                  $.return_statement,
                  $.break_statement,
                  $.continue_statement,
                  $.raise_statement,
                  $._expression,
                ),
              ),
            ),
            field("handler", $.catch_match),
          ),
        ),
      ),

    // `catch match { cases }`: one token, as the compiler never reads a
    // `match` expression right after `catch`
    catch_match: ($) =>
      seq(
        alias(token(seq("catch", /[ \t\r\n]+/, "match")), "catch match"),
        field("body", $.match_body),
      ),

    // start..end and start..=end ranges
    range_expression: ($) =>
      prec.left(
        9,
        seq(
          field("start", $._expression),
          choice("..", "..="),
          field("end", $._expression),
        ),
      ),

    // @copy expr
    copy_expression: ($) => prec.right(12, seq("@copy", $._expression)),

    // async ["name"] stmt (launch coroutine inline)
    async_expression: ($) =>
      prec.right(
        12,
        seq("async", optional(field("name", $.string_literal)), field("body", choice($.block, $._expression))),
      ),

    // @async ["name"] call  (start a task)
    async_task_expression: ($) =>
      prec.right(
        12,
        seq("@", "async", optional(field("name", $.string_literal)), field("call", $._expression)),
      ),

    // launch method_call
    // launch ["name"] [|captures|] expr | { block }  (compiler: launchExpr)
    launch_expression: ($) =>
      prec.right(
        12,
        seq(
          "launch",
          optional(field("name", $.string_literal)),
          choice(
            field("body", choice($.block, $._expression)),
            // with captures the body is a block (a bare expression after
            // |..| would read as a lambda)
            seq($.closure_capture_list, field("body", $.block)),
          ),
        ),
      ),

    // defined IDENT  (preprocessor check, used in #if/##if)
    defined_expression: ($) =>
      prec(13, seq("defined", field("name", $.identifier))),

    // cond ? then : else
    ternary_expression: ($) =>
      prec.right(
        0,
        seq(
          field("condition", $._expression),
          choice(seq("?", field("consequence", $._expression), ":"), "?:"),
          field("alternative", $._expression),
        ),
      ),

    // expr is #Type | expr is Type | expr is .Variant | expr is .#{V.name}
    is_expression: ($) =>
      prec.left(
        11,
        seq(
          field("expression", $._expression),
          "is",
          choice(
            seq("#", field("type", $._type)),
            field("variant", $.implicit_member_expression),
            field("type", $._type),
          ),
        ),
      ),

    // #T, #i32, #(bool, i32), #base_of!(#T)  — typeinfo expression
    typeinfo_expression: ($) =>
      prec(
        13,
        seq(
          "#",
          choice(
            seq(field("macro", $.identifier), "!", field("arguments", $.argument_list)),
            field("type", $._type),
          ),
        ),
      ),

    // #`T as M, i => transform(M, i), condition(M, i)?`  — tuple type transform
    tuple_transform_expression: ($) =>
      seq(
        token("#`"),
        field("source", $._type),
        "as",
        field("member", $.identifier),
        optional(seq(",", field("index", $.identifier))),
        "=>",
        field("transform", $._expression),
        optional(seq(",", field("condition", $._expression))),
        token.immediate("`"),
      ),

    // =========================================================================
    // Identifier
    // =========================================================================
    identifier: ($) => /[a-zA-Z_][a-zA-Z0-9_]*/,
  },
});

// =========================================================================
// Helpers
// =========================================================================
function commaSep(rule) {
  return optional(commaSep1(rule));
}

function commaSep1(rule) {
  return seq(rule, repeat(seq(",", rule)), optional(","));
}

function commaSep1NoTrailing(rule) {
  return seq(rule, repeat(seq(",", rule)));
}

function commaSep2(rule) {
  return seq(rule, ",", rule, repeat(seq(",", rule)), optional(","));
}
