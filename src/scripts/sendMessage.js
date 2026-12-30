// Sends a contact message. Shared by the business card and the email form.
//
// Web3Forms (https://web3forms.com) delivers it to the inbox the key belongs to.
// The key is public by design: it ships in the page and can only send to that inbox.
// PUBLIC_WEB3FORMS_KEY overrides it. Without any key, the visitor's own mail app
// opens with the message ready.
const accessKey = import.meta.env.PUBLIC_WEB3FORMS_KEY || "d950fb5b-e54b-41cd-a4ce-b399fe9e66df";

// The name of the first field that needs attention, or "" when all are fine.
export function missingField(form, order) {
  return (
    order.find((name) => {
      const value = form.elements[name].value.trim();
      return !value || (name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
    }) ?? ""
  );
}

// The terminal of the developer view listens to this.
function announce(email, delivered) {
  window.dispatchEvent(new CustomEvent("contact:sent", { detail: { email, delivered } }));
}

// Resolves to "sent" or "mail-app", and rejects when the delivery fails.
export async function sendMessage(form, { to, subject }) {
  const [name, email, message] = ["name", "email", "message"].map((field) => form.elements[field].value.trim());
  const title = subject.replace("{name}", name);

  if (!accessKey) {
    const body = `${message}\n\n${name} (${email})`;
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    announce(to, false);
    return "mail-app";
  }

  const response = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ access_key: accessKey, subject: title, from_name: name, name, email, message, botcheck: "" }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error(result.message || "The message was not delivered");
  announce(to, true);
  return "sent";
}
