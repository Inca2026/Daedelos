async function hashPassword(password) {
  const data = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const me = url.searchParams.get("me");

  if (action === "profile") {
    const target = url.searchParams.get("username");
    const user = await env.DB.prepare(
      "SELECT username, display_name, bio, avatar_url, banner_url FROM users WHERE username = ?"
    ).bind(target).first();
    return Response.json({ user });
  }

  if (action === "friends") {
    const { results } = await env.DB.prepare(
      "SELECT id, sender, receiver, status FROM friends WHERE sender = ? OR receiver = ?"
    ).bind(me, me).all();
    return Response.json({ friends: results || [] });
  }

  if (action === "rooms") {
    const { results } = await env.DB.prepare("SELECT * FROM rooms").all();
    const myRooms = (results || []).filter((r) =>
      r.members.split(",").map((m) => m.trim()).includes(me)
    );
    return Response.json({ rooms: myRooms });
  }

  if (action === "messages") {
    const roomId = url.searchParams.get("roomId");
    if (roomId && roomId !== "null") {
      const { results } = await env.DB.prepare(
        `SELECT m.id, m.sender, m.content, m.created_at, u.display_name, u.avatar_url
         FROM messages m LEFT JOIN users u ON m.sender = u.username
         WHERE m.room_id = ? ORDER BY m.id ASC LIMIT 100`
      ).bind(roomId).all();
      return Response.json({ messages: results || [] });
    } else {
      const u1 = url.searchParams.get("u1");
      const u2 = url.searchParams.get("u2");
      const { results } = await env.DB.prepare(
        `SELECT m.id, m.sender, m.receiver, m.content, m.created_at, u.display_name, u.avatar_url
         FROM messages m LEFT JOIN users u ON m.sender = u.username
         WHERE m.room_id IS NULL AND ((m.sender = ? AND m.receiver = ?) OR (m.sender = ? AND m.receiver = ?))
         ORDER BY m.id ASC LIMIT 100`
      ).bind(u1, u2, u2, u1).all();
      return Response.json({ messages: results || [] });
    }
  }

  return Response.json({ error: "Invalid GET action" }, { status: 400 });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json();

  if (body.action === "register") {
    const hash = await hashPassword(body.password);
    try {
      await env.DB.prepare(
        "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)"
      ).bind(body.username, hash, body.username).run();
      return Response.json({ username: body.username });
    } catch {
      return Response.json({ error: "Username already taken" }, { status: 400 });
    }
  }

  if (body.action === "login") {
    const hash = await hashPassword(body.password);
    const user = await env.DB.prepare(
      "SELECT username FROM users WHERE username = ? AND password_hash = ?"
    ).bind(body.username, hash).first();
    if (!user) return Response.json({ error: "Invalid credentials" }, { status: 401 });
    return Response.json({ username: user.username });
  }

  if (body.action === "update_profile") {
    await env.DB.prepare(
      "UPDATE users SET display_name = ?, bio = ?, avatar_url = ?, banner_url = ? WHERE username = ?"
    ).bind(body.display_name, body.bio, body.avatar_url, body.banner_url, body.username).run();
    return Response.json({ ok: true });
  }

  if (body.action === "friend_request") {
    const target = await env.DB.prepare("SELECT username FROM users WHERE username = ?")
      .bind(body.receiver).first();
    if (!target) return Response.json({ error: "User not found" }, { status: 404 });
    if (body.sender === body.receiver) return Response.json({ error: "Cannot add yourself" }, { status: 400 });

    try {
      await env.DB.prepare(
        "INSERT INTO friends (sender, receiver, status) VALUES (?, ?, 'pending')"
      ).bind(body.sender, body.receiver).run();
      return Response.json({ ok: true });
    } catch {
      return Response.json({ error: "Request already exists" }, { status: 400 });
    }
  }

  if (body.action === "friend_respond") {
    if (body.accept) {
      await env.DB.prepare("UPDATE friends SET status = 'accepted' WHERE id = ?")
        .bind(body.id).run();
    } else {
      await env.DB.prepare("DELETE FROM friends WHERE id = ?").bind(body.id).run();
    }
    return Response.json({ ok: true });
  }

  if (body.action === "create_room") {
    const membersList = Array.from(new Set([body.owner, ...body.members])).join(",");
    await env.DB.prepare(
      "INSERT INTO rooms (name, type, owner, members) VALUES (?, ?, ?, ?)"
    ).bind(body.name, body.type, body.owner, membersList).run();
    return Response.json({ ok: true });
  }

  if (body.action === "send") {
    await env.DB.prepare(
      "INSERT INTO messages (sender, receiver, content, room_id) VALUES (?, ?, ?, ?)"
    ).bind(body.sender, body.receiver || "", body.content, body.roomId || null).run();
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Invalid POST action" }, { status: 400 });
}
