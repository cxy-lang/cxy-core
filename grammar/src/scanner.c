#include "tree_sitter/parser.h"
#include <string.h>
#include <stdlib.h>

// Token types - must match the order in grammar.js externals array
enum TokenType {
  BLOCK_OPEN,
  COMPTIME_EXPAND_OPEN,
  COMPTIME_EXPAND_CLOSE,
  CASE_DOT,
  PRIVATE_MINUS,
  RETURN_END,
};

// Scanner state: tracks how deep we are inside #{ ... } nesting
typedef struct {
  int comptime_depth;
} Scanner;

void *tree_sitter_cxy_external_scanner_create(void) {
  Scanner *s = malloc(sizeof(Scanner));
  s->comptime_depth = 0;
  return s;
}

void tree_sitter_cxy_external_scanner_destroy(void *payload) {
  free(payload);
}

unsigned tree_sitter_cxy_external_scanner_serialize(void *payload, char *buffer) {
  Scanner *s = (Scanner *)payload;
  buffer[0] = (char)s->comptime_depth;
  return 1;
}

void tree_sitter_cxy_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *s = (Scanner *)payload;
  s->comptime_depth = (length > 0) ? (unsigned char)buffer[0] : 0;
}

static void skip_whitespace_and_comments(TSLexer *lexer) {
  for (;;) {
    // Skip whitespace
    while (lexer->lookahead == ' '  ||
           lexer->lookahead == '\t' ||
           lexer->lookahead == '\n' ||
           lexer->lookahead == '\r') {
      lexer->advance(lexer, true);
    }
    // Skip line comments
    if (lexer->lookahead == '/') {
      // Peek ahead — we can't un-advance, so mark end here
      lexer->advance(lexer, true);
      if (lexer->lookahead == '/') {
        lexer->advance(lexer, true);
        while (lexer->lookahead != '\n' && lexer->lookahead != 0) {
          lexer->advance(lexer, true);
        }
        continue;
      }
      // Not a comment — we consumed a '/' we shouldn't have.
      // Return and let the grammar handle it (this is rare here).
      return;
    }
    break;
  }
}

bool tree_sitter_cxy_external_scanner_scan(void *payload, TSLexer *lexer,
                                            const bool *valid_symbols) {
  Scanner *s = (Scanner *)payload;

  // -------------------------------------------------------------------------
  // RETURN_END: zero-width token right after `return` when the next token is
  // an `if` on a later line. The compiler ends the return there (statement:
  // `if` only continues a return on the same line).
  // -------------------------------------------------------------------------
  if (valid_symbols[RETURN_END] &&
      !(valid_symbols[BLOCK_OPEN] && valid_symbols[CASE_DOT])) {
    bool saw_newline = false;
    while (lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
           lexer->lookahead == '\n' || lexer->lookahead == '\r') {
      if (lexer->lookahead == '\n') saw_newline = true;
      lexer->advance(lexer, true);
    }
    // Not an `if` on a new line: fall through to the other tokens
    // (whitespace already skipped is fine for them).
    if (!saw_newline || lexer->lookahead != 'i') goto other_tokens;
    lexer->mark_end(lexer);
    lexer->advance(lexer, false);
    if (lexer->lookahead != 'f') return false;
    lexer->advance(lexer, false);
    int32_t c = lexer->lookahead;
    if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
        (c >= '0' && c <= '9') || c == '_') {
      return false;
    }
    lexer->result_symbol = RETURN_END;
    return true;
  }
other_tokens:

  // -------------------------------------------------------------------------
  // COMPTIME_EXPAND_OPEN: match '#{'
  // -------------------------------------------------------------------------
  if (valid_symbols[COMPTIME_EXPAND_OPEN]) {
    skip_whitespace_and_comments(lexer);
    if (lexer->lookahead == '#') {
      lexer->advance(lexer, false);
      if (lexer->lookahead == '{') {
        lexer->advance(lexer, false);
        s->comptime_depth++;
        lexer->result_symbol = COMPTIME_EXPAND_OPEN;
        return true;
      }
    }
  }

  // -------------------------------------------------------------------------
  // COMPTIME_EXPAND_CLOSE: match '}' that closes a '#{' block
  // -------------------------------------------------------------------------
  if (valid_symbols[COMPTIME_EXPAND_CLOSE] && s->comptime_depth > 0) {
    skip_whitespace_and_comments(lexer);
    if (lexer->lookahead == '}') {
      lexer->advance(lexer, false);
      s->comptime_depth--;
      lexer->result_symbol = COMPTIME_EXPAND_CLOSE;
      return true;
    }
  }

  // -------------------------------------------------------------------------
  // CASE_DOT: zero-width token before `.Variant(...) =>` / `.Variant,` in
  // switch/match arms so newline-separated `.Variant` arms don't attach as
  // `.field` on the previous arm's expression.
  // -------------------------------------------------------------------------
  if (valid_symbols[CASE_DOT]) {
    bool saw_newline = false;
    for (;;) {
      while (lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
             lexer->lookahead == '\n' || lexer->lookahead == '\r') {
        if (lexer->lookahead == '\n') saw_newline = true;
        lexer->advance(lexer, true);
      }
      if (lexer->lookahead == '/') {
        lexer->advance(lexer, true);
        if (lexer->lookahead == '/') {
          lexer->advance(lexer, true);
          while (lexer->lookahead != '\n' && lexer->lookahead != 0) {
            lexer->advance(lexer, true);
          }
          continue;
        }
        return false;
      }
      break;
    }
    if (lexer->lookahead == '.') {
      lexer->mark_end(lexer);
      lexer->advance(lexer, false);
      // Skip identifier or `#{...}`
      if (lexer->lookahead == '#') {
        lexer->advance(lexer, false);
        if (lexer->lookahead == '{') {
          int depth = 1;
          lexer->advance(lexer, false);
          while (depth > 0 && lexer->lookahead != 0) {
            if (lexer->lookahead == '{') depth++;
            else if (lexer->lookahead == '}') depth--;
            lexer->advance(lexer, false);
          }
        }
      } else if ((lexer->lookahead >= 'a' && lexer->lookahead <= 'z') ||
                 (lexer->lookahead >= 'A' && lexer->lookahead <= 'Z') ||
                 lexer->lookahead == '_') {
        while ((lexer->lookahead >= 'a' && lexer->lookahead <= 'z') ||
               (lexer->lookahead >= 'A' && lexer->lookahead <= 'Z') ||
               (lexer->lookahead >= '0' && lexer->lookahead <= '9') ||
               lexer->lookahead == '_') {
          lexer->advance(lexer, false);
        }
      } else {
        return false;
      }
      // Optional whitespace + optional payload `(...)`
      while (lexer->lookahead == ' ' || lexer->lookahead == '\t') {
        lexer->advance(lexer, false);
      }
      if (lexer->lookahead == '(') {
        int depth = 1;
        lexer->advance(lexer, false);
        while (depth > 0 && lexer->lookahead != 0) {
          if (lexer->lookahead == '(') depth++;
          else if (lexer->lookahead == ')') depth--;
          lexer->advance(lexer, false);
        }
      }
      while (lexer->lookahead == ' ' || lexer->lookahead == '\t') {
        lexer->advance(lexer, false);
      }
      if (lexer->lookahead == ',') {
        lexer->result_symbol = CASE_DOT;
        return true;
      }
      if (lexer->lookahead == '=') {
        lexer->advance(lexer, false);
        if (lexer->lookahead == '>') {
          lexer->result_symbol = CASE_DOT;
          return true;
        }
      }
      return false;
    }
    if (lexer->lookahead == '-') {
      lexer->mark_end(lexer);
      lexer->advance(lexer, false);
      if (lexer->lookahead >= '0' && lexer->lookahead <= '9') {
        while ((lexer->lookahead >= '0' && lexer->lookahead <= '9') ||
               lexer->lookahead == '.' || lexer->lookahead == '=') {
          if (lexer->lookahead == '=') {
            lexer->advance(lexer, false);
            if (lexer->lookahead == '>') {
              lexer->result_symbol = CASE_DOT;
              return true;
            }
            continue;
          }
          lexer->advance(lexer, false);
        }
        while (lexer->lookahead == ' ' || lexer->lookahead == '\t') {
          lexer->advance(lexer, false);
        }
        if (lexer->lookahead == '=') {
          lexer->advance(lexer, false);
          if (lexer->lookahead == '>') {
            lexer->result_symbol = CASE_DOT;
            return true;
          }
        }
      }
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // PRIVATE_MINUS: matches `-` when introducing a private struct/class member
  // (`- func ...`, `- const ...`, `- virtual ...`, `- async ...`, `- name: ...`)
  // so an expression-bodied method (`=> expr`) doesn't parse `-` as subtraction.
  // -------------------------------------------------------------------------
  if (valid_symbols[PRIVATE_MINUS]) {
    skip_whitespace_and_comments(lexer);
    if (lexer->lookahead == '-') {
      lexer->advance(lexer, false);
      lexer->mark_end(lexer);
      if (lexer->lookahead == ' ' || lexer->lookahead == '\t') {
        while (lexer->lookahead == ' ' || lexer->lookahead == '\t') {
          lexer->advance(lexer, false);
        }
        char word[16];
        int wi = 0;
        if ((lexer->lookahead >= 'a' && lexer->lookahead <= 'z') ||
            (lexer->lookahead >= 'A' && lexer->lookahead <= 'Z') ||
            lexer->lookahead == '_') {
          while ((lexer->lookahead >= 'a' && lexer->lookahead <= 'z') ||
                 (lexer->lookahead >= 'A' && lexer->lookahead <= 'Z') ||
                 (lexer->lookahead >= '0' && lexer->lookahead <= '9') ||
                 lexer->lookahead == '_') {
            if (wi < 15) word[wi++] = (char)lexer->lookahead;
            lexer->advance(lexer, false);
          }
          word[wi] = '\0';
          if (strcmp(word, "func") == 0 || strcmp(word, "const") == 0 ||
              strcmp(word, "virtual") == 0 || strcmp(word, "async") == 0) {
            lexer->result_symbol = PRIVATE_MINUS;
            return true;
          }
          while (lexer->lookahead == ' ' || lexer->lookahead == '\t') {
            lexer->advance(lexer, false);
          }
          if (lexer->lookahead == ':' || lexer->lookahead == '=') {
            lexer->result_symbol = PRIVATE_MINUS;
            return true;
          }
        }
      }
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // BLOCK_OPEN: zero-width token emitted just before '{' to signal that the
  // expression before it is a complete condition (not a struct literal name).
  // We do NOT consume the '{' — the grammar rule does that.
  // -------------------------------------------------------------------------
  if (valid_symbols[BLOCK_OPEN]) {
    skip_whitespace_and_comments(lexer);
    if (lexer->lookahead == '{') {
      lexer->result_symbol = BLOCK_OPEN;
      return true;
    }
  }

  return false;
}