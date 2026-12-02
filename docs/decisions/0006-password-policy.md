# 0006. NIST password policy, no breached-password lookup yet

Date: 2026-12-01
Status: accepted

## Context

The policy required 8 characters with an upper case letter, a lower case letter and a digit. NIST SP 800-63B-4 asks for length, forbids composition rules, and asks that known-bad passwords are refused.

## Decision

- 15 to 256 characters when the password is the only factor, no composition rules.
- A small built-in blocklist (a few well-known long passwords, one repeated character, a short block repeated), and the password may not contain the email name (four characters or more).
- Login accepts up to 256 characters and has no policy, because accounts created under the old policy keep their old passwords.

## Not adopted

A breached-password lookup (the Have I Been Pwned range API sends only the first 5 characters of a SHA-1 hash). It is an outside call, so it needs the user's yes (`.claude/rules/ask-first.md`). Until then the 15-character minimum is the main defence, and the blocklist is deliberately tiny.

## Consequences

- Passphrases work; `Password1!` does not.
- Clients that checked the old rules (8 characters, mixed case) must change.
