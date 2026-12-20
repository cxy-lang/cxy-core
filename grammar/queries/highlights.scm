; ===========================================================================
; Comments
; ===========================================================================
(line_comment) @comment
(block_comment) @comment

; ===========================================================================
; Base identifier fallback (must precede specific identifier captures in Zed)
; ===========================================================================
(identifier) @variable

; ===========================================================================
; Keywords
; ===========================================================================
[
  "func"
  "var"
  "const"
  "type"
  "struct"
  "class"
  "interface"
  "enum"
  "extend"
  "module"
  "package"
  "plugin"
  "import"
  "export"
  "from"
  "as"
  "pub"
  "extern"
  "native"
  "async"
  "virtual"
  "macro"
  "test"
  "exception"
  "delete"
  "ptrof"
  "launch"
  "is"
  "iterator"
] @keyword

; Control flow
[
  "if"
  "else"
  "match"
  "switch"
  "case"
  "default"
  "for"
  "in"
  "!in"
  "while"
  "break"
  "continue"
  "return"
  "yield"
  "raise"
  "catch"
  "defer"
  "defer!"
  "discard"
] @keyword.control

; Compile-time keywords
[
  "#if"
  "##if"
  "#for"
  "#const"
  "defined"
] @keyword.directive

; Visibility / modifiers
[
  "pub"
  "extern"
  "native"
  "virtual"
] @keyword.modifier

; Memory / async
[
  "async"
  "launch"
  "ptrof"
  "delete"
  "@copy"
] @keyword.storage

; Labels ('outer)
(label) @label

; ===========================================================================
; Types
; ===========================================================================
(primitive_type) @type.builtin

(named_type)           @type
(struct_declaration    name: (identifier) @type)
(class_declaration     name: (identifier) @type)
(interface_declaration name: (identifier) @type)
(enum_declaration      name: (identifier) @type)
(type_declaration      name: (identifier) @type)
(exception_declaration name: (identifier) @type)
(generic_type          name: (identifier) @type)
(type_parameter        name: (identifier) @type.parameter)
(type_alias_member     name: (identifier) @type)

; ===========================================================================
; Declarations
; ===========================================================================

; Function names
(function_declaration
  name: (identifier) @function)
(expression_function_declaration
  name: (identifier) @function)
(function_signature
  name: (identifier) @function)

; Operator overload names  e.g. `init`, `==`, `<<`
(function_declaration
  name: (operator_name) @function.special)
(expression_function_declaration
  name: (operator_name) @function.special)
(function_signature
  name: (operator_name) @function.special)

; Test declarations
(test_declaration
  name: (string_literal) @function)

; Module & package
(module_declaration
  name: (identifier) @module)
(package_declaration
  name: (identifier) @module)

; Enum variants & patterns
(enum_variant name: (identifier) @constant)
(enum_variant_field name: (identifier) @property)
(enum_pattern variant: (identifier) @constant)
(enum_pattern_arg field: (identifier) @property)
(implicit_member_expression name: (identifier) @constant)

; Field declarations, initializers & destructuring
(field_declaration name: (identifier) @property)
(field_initializer name: (identifier) @property)
(struct_binding_field name: (identifier) @property)
(named_argument name: (identifier) @variable.parameter)

; Annotation member  (`noComparator = true)
(annotation_member) @attribute

; ===========================================================================
; Calls & field access
; ===========================================================================
(field_expression          field: (identifier) @property)
(optional_field_expression field: (identifier) @property)
(pointer_field_expression  field: (identifier) @property)

(call_expression
  function: (identifier) @function.call)
(call_expression
  function: (field_expression field: (identifier) @function.method))
(call_expression
  function: (optional_field_expression field: (identifier) @function.method))
(call_expression
  function: (pointer_field_expression field: (identifier) @function.method))

; Macro invocations  e.g. ok!(), sizeof!(), implements!()
(macro_invocation name: (identifier) @function.macro)
(typeinfo_expression macro: (identifier) @function.macro)

; ===========================================================================
; Variables, parameters & constants
; ===========================================================================
(parameter        name: (identifier) @variable.parameter)
(lambda_parameter name: (identifier) @variable.parameter)

; Constants — ALL_CAPS
((identifier) @constant
  (#match? @constant "^[A-Z][A-Z0-9_]+$"))

; Special built-in identifiers
((identifier) @variable.builtin
  (#match? @variable.builtin "^(this|super)$"))

(this_literal) @variable.builtin
(super_literal) @variable.builtin

; ===========================================================================
; Attributes  @inline, @property, @distinct, @[prop, inline]
; ===========================================================================
(attribute_declaration "@" @attribute)
(attribute_item name: (identifier) @attribute)

; ===========================================================================
; Literals
; ===========================================================================
(raw_string_literal)   @string
(string_literal)       @string
(string_interpolation) @string.special
(char_literal)         @string
(integer_literal)      @number
(float_literal)        @number.float
(boolean_literal)      @constant.builtin
(null_literal)         @constant.builtin

; ===========================================================================
; Comptime expand #{ }
; ===========================================================================
(comptime_expand) @punctuation.special

; ===========================================================================
; Typeinfo & Tuple Transform
; ===========================================================================

; #T, #i32, #(bool, i32)  — typeinfo prefix
(typeinfo_expression "#" @keyword.directive)

; #`T as M, i => ...`  — tuple type transformation
(tuple_transform_expression) @keyword.directive

; ===========================================================================
; Operators
; ===========================================================================
[
  "+"   "-"   "*"   "/"   "%"
  "="   "+="  "-="  "*="  "/="  "%="
  "&="  "|="  "^="  "<<=" ">>=" "??="
  "=="  "!="  "<"   ">"   "<="  ">="
  "&&"  "||"  "!"   "&"   "|"   "^"   "~"
  "<<"  ">>"  "++"  "--"
  "=>"  "->"  ".."  "..=" "..." "!:"  "as"
  "??"  "?."  "?.[" "::"
] @operator

; ===========================================================================
; Punctuation
; ===========================================================================
[ "(" ")" "[" "]" "{" "}" ] @punctuation.bracket
[ ";" "," "." ":"          ] @punctuation.delimiter

; Added with the E1a grammar fixes
(macro_invocation name: (field_expression field: (identifier) @function.macro))
(plugin_action_expression action: (identifier) @function.macro)
(annotation_name) @attribute
(symbol_expression) @string.special.symbol
(weak_type "weak" @attribute)
(comptime_block "comptime" @attribute)
(async_task_expression "async" @keyword)
(asm_statement "asm" @keyword)
(const_type "const" @keyword)
(closure_capture name: (identifier) @variable.parameter)
(iterator_argument name: (identifier) @variable.parameter)
(tuple_transform_type member: (identifier) @type.parameter)
