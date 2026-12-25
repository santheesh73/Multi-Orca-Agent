export const formatContact = ({ name, email, phone }) => `${name} <${email}>${phone ? `, ${phone}` : ""}`;
