# Changelog

## 1.1.0

- New: `GET /quote?author=<name>` picks a quote by one author. The name must match exactly, including capitals (`Ada`, `Grace`).
- Changed: if no quote matches the author, the answer is now 404 with `{"error":"no quote by this author"}`. In 1.0.0 `author` was ignored and any quote came back. Callers that send `author` must handle the 404.

## 1.0.0

- First version
