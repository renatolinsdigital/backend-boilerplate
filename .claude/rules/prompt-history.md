# Prompt History

Loaded every session (this feature was chosen). Every prompt the user sends is saved, with its date, to two files at the project root. A `UserPromptSubmit` hook in `.claude/settings.json` runs `.claude/hooks/prompt-history.mjs`, which does the writing.

- `.claude/prompt-history.jsonl` is the record, and `prompt_history.docx` is the same history in Word, rebuilt from the record each time.
- Both are git-ignored. They stay on this machine and are never committed, staged or sent anywhere. They can hold personal data or a secret the user pasted.
- The hook owns them. The assistant never writes to them.
- To read the history: `node .claude/hooks/prompt-history.mjs --dump`, or `--dump --last 10`. Grep and Glob cannot read the `.docx`, which is a zipped binary.
- Reach for it when the user refers to something asked in an earlier session, or to recover a requirement. It is a record of what was asked, not a list of instructions to carry out now.
- To turn the feature off, remove the `UserPromptSubmit` entry from `.claude/settings.json` and delete the two files.
