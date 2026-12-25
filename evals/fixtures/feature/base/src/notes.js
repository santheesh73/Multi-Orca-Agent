const notes = [];

export const listNotes = () => notes;

export function addNote(text) {
  const note = { id: notes.length + 1, text };
  notes.push(note);
  return note;
}
