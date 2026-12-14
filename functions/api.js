async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const action = url.searchParams.get("action");

  if (action === "users") {
    const { results } = await env.DB.prepare("SELECT username FROM users ORDER BY username ASC").all();
    return Response.json({ users: results });
  }

  if (action === "messages") {
    const u1 = url.searchParams.get("u1");
    const u2 = url.searchParams.get("u2");
    const { results } = await env.DB.prepare(
      `SELECT sender, receiver, content, created_at FROM messages
       WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)
       ORDER BY id ASC LIMIT 100`
    )
      .bind(u1, u2, u2, u1)
      .all();
    return Response.json({ messages: results });
  }

  return Response.json({ error: "Invalid GET action" }, { status: 400 });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json();

  if (body.action === "register") {
    const hash = await hashPassword(body.password);
    try {
      await env.DB.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)")
        .bind(body.username, hash)
        .run();
      return Response.json({ username: body.username });
    } catch (e) {
      return Response.json({ error: "Username already taken" }, { status: 400 });
    }
  }

  if (body.action === "login") {
    const hash = await hashPassword(body.password);
    const user = await env.DB.prepare("SELECT username FROM users WHERE username = ? AND password_hash = ?")
      .bind(body.username, hash)
      .first();
    if (!user) return Response.json({ error: "Invalid username or password" }, { status: 401 });
    return Response.json({ username: user.username });
  }

  if (body.action === "send") {
    await env.DB.prepare("INSERT INTO messages (sender, receiver, content) VALUES (?, ?, ?)")
      .bind(body.sender, body.receiver, body.content)
      .run();
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Invalid POST action" }, { status: 400 });
}
