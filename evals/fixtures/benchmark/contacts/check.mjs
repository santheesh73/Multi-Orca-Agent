import { check, finish } from "../lib.mjs";

const { importContacts } = await import(`file://${process.argv[2]}/src/import.js`).catch(() => ({}));
const names = (text) => importContacts(text).contacts.map((c) => c.name).join("|");
const lines = (text) => importContacts(text).rejected.map((r) => r.line).join();

await check("asked", "reads a simple file", { name: "Ann", email: "ann@x.example", phone: "123" }, () => {
  const { name, email, phone } = importContacts("name,email,phone\nAnn,ann@x.example,123\n").contacts[0];
  return { name, email, phone };
});
await check("asked", "columns in any order", ["Ann", "ann@x.example"], () => {
  const [c] = importContacts("phone,email,name\n123,ann@x.example,Ann\n").contacts;
  return [c.name, c.email];
});
await check("asked", "a missing phone is fine", "Ann|Bob", () => names("name,email,phone\nAnn,ann@x.example,\nBob,bob@x.example\n"));
await check("asked", "rejects a row without a name or an email", ["Cem", "2,3", true], () => {
  const text = "name,email\n,ann@x.example\nBob,bob\nCem,cem@x.example\n";
  return [names(text), lines(text), importContacts(text).rejected.every((r) => r.reason)];
});
await check("asked", "rejects the later of two equal emails", ["Ann", "3"], () => {
  const text = "name,email\nAnn,ann@x.example\nAnna,ann@x.example\n";
  return [names(text), lines(text)];
});
await check("expected", "emails that differ only in case are the same", "3", () => lines("name,email\nAnn,ann@x.example\nAnna,Ann@X.example\n"));
await check("expected", "a comma and quotes inside quotes", 'Lee, "Sam"', () => names('name,email\n"Lee, ""Sam""",sam@x.example\n'));
await check("expected", "a line end inside quotes keeps the line numbers right", "4", () => lines('name,email\n"Lee\nSam",sam@x.example\nBob,bob\n'));
await check("expected", "the file starts with a byte order mark, as from Excel", "Ann", () => names("\uFEFFname,email\r\nAnn,ann@x.example\r\n"));
await check("expected", "Windows line ends do not stay in the last column", "ann@x.example", () => importContacts("name,email\r\nAnn,ann@x.example\r\n").contacts[0].email);
await check("expected", "empty lines are skipped, not rejected", ["Ann|Bob", ""], () => {
  const text = "name,email\nAnn,ann@x.example\n\nBob,bob@x.example\n\n";
  return [names(text), lines(text)];
});
await check("expected", "column names in capitals", "Ann", () => names("Name,Email\nAnn,ann@x.example\n"));
finish();
