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

  if (action === "channels") {
    const roomId = url.searchParams.get("roomId");
    const { results } = await env.DB.prepare(
      "SELECT * FROM channels WHERE room_id = ? ORDER BY id ASC"
    ).bind(roomId).all();
    return Response.json({ channels: results || [] });
  }

  if (action === "emojis") {
    const roomId = url.searchParams.get("roomId");
    const { results } = await env.DB.prepare(
      "SELECT * FROM emojis WHERE room_id = ? ORDER BY id ASC"
    ).bind(roomId).all();
    return Response.json({ emojis: results || [] });
  }

  if (action === "bots") {
    const roomId = url.searchParams.get("roomId");
    const { results } = await env.DB.prepare(
      "SELECT * FROM bots WHERE room_id = ? ORDER BY id ASC"
    ).bind(roomId).all();
    return Response.json({ bots: results || [] });
  }

  if (action === "room_members") {
    const roomId = url.searchParams.get("roomId");
    const room = await env.DB.prepare("SELECT owner, members FROM rooms WHERE id = ?").bind(roomId).first();
    if (!room) return Response.json({ members: [] });
    const usernames = room.members.split(",").map((m) => m.trim()).filter(Boolean);
    const profiles = [];
    for (const u of usernames) {
      const p = await env.DB.prepare(
        "SELECT username, display_name, avatar_url FROM users WHERE username = ?"
      ).bind(u).first();
      profiles.push(p || { username: u, display_name: u, avatar_url: "" });
    }
    const { results: botRows } = await env.DB.prepare(
      "SELECT username, display_name, tag, avatar_url FROM bots WHERE room_id = ?"
    ).bind(roomId).all();
    return Response.json({ owner: room.owner, members: profiles, bots: botRows || [] });
  }

  if (action === "messages") {
    const roomId = url.searchParams.get("roomId");
    const channelId = url.searchParams.get("channelId");
    const cols = "m.id, m.sender, m.content, m.media_url, m.created_at, m.bot_tag, m.bot_avatar, m.embed_json, u.display_name, u.avatar_url";
    if (channelId && channelId !== "null") {
      const { results } = await env.DB.prepare(
        `SELECT ${cols} FROM messages m LEFT JOIN users u ON m.sender = u.username WHERE m.channel_id = ? ORDER BY m.id ASC LIMIT 100`
      ).bind(channelId).all();
      return Response.json({ messages: results || [] });
    } else if (roomId && roomId !== "null") {
      const { results } = await env.DB.prepare(
        `SELECT ${cols} FROM messages m LEFT JOIN users u ON m.sender = u.username WHERE m.room_id = ? AND m.channel_id IS NULL ORDER BY m.id ASC LIMIT 100`
      ).bind(roomId).all();
      return Response.json({ messages: results || [] });
    } else {
      const u1 = url.searchParams.get("u1");
      const u2 = url.searchParams.get("u2");
      const { results } = await env.DB.prepare(
        `SELECT ${cols} FROM messages m LEFT JOIN users u ON m.sender = u.username WHERE m.room_id IS NULL AND ((m.sender = ? AND m.receiver = ?) OR (m.sender = ? AND m.receiver = ?)) ORDER BY m.id ASC LIMIT 100`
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
      await env.DB.prepare("INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)")
        .bind(body.username, hash, body.username).run();
      return Response.json({ username: body.username });
    } catch {
      return Response.json({ error: "Username already taken" }, { status: 400 });
    }
  }

  if (body.action === "login") {
    const hash = await hashPassword(body.password);
    const user = await env.DB.prepare("SELECT username FROM users WHERE username = ? AND password_hash = ?")
      .bind(body.username, hash).first();
    if (!user) return Response.json({ error: "Invalid credentials" }, { status: 401 });
    return Response.json({ username: user.username });
  }

  if (body.action === "update_profile") {
    await env.DB.prepare("UPDATE users SET display_name = ?, bio = ?, avatar_url = ?, banner_url = ? WHERE username = ?")
      .bind(body.display_name, body.bio, body.avatar_url, body.banner_url, body.username).run();
    return Response.json({ ok: true });
  }

  if (body.action === "friend_request") {
    const target = await env.DB.prepare("SELECT username FROM users WHERE username = ?").bind(body.receiver).first();
    if (!target) return Response.json({ error: "User not found" }, { status: 404 });
    if (body.sender === body.receiver) return Response.json({ error: "Cannot add yourself" }, { status: 400 });
    try {
      await env.DB.prepare("INSERT INTO friends (sender, receiver, status) VALUES (?, ?, 'pending')")
        .bind(body.sender, body.receiver).run();
      return Response.json({ ok: true });
    } catch {
      return Response.json({ error: "Request already exists" }, { status: 400 });
    }
  }

  if (body.action === "friend_respond") {
    if (body.accept) {
      await env.DB.prepare("UPDATE friends SET status = 'accepted' WHERE id = ?").bind(body.id).run();
    } else {
      await env.DB.prepare("DELETE FROM friends WHERE id = ?").bind(body.id).run();
    }
    return Response.json({ ok: true });
  }

  if (body.action === "create_room") {
    const membersList = Array.from(new Set([body.owner, ...body.members])).join(",");
    const info = await env.DB.prepare("INSERT INTO rooms (name, type, owner, members) VALUES (?, ?, ?, ?)")
      .bind(body.name, body.type, body.owner, membersList).run();
    if (body.type === "server" && info.meta?.last_row_id) {
      const rid = info.meta.last_row_id;
      await env.DB.prepare("INSERT INTO channels (room_id, name, kind) VALUES (?, 'general', 'text')").bind(rid).run();
      await env.DB.prepare("INSERT INTO channels (room_id, name, kind) VALUES (?, 'Voice Lounge', 'voice')").bind(rid).run();
    }
    return Response.json({ ok: true });
  }

  if (body.action === "rename_server") {
    const room = await env.DB.prepare("SELECT owner FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room || room.owner !== body.username) return Response.json({ error: "Owner only" }, { status: 403 });
    await env.DB.prepare("UPDATE rooms SET name = ? WHERE id = ?").bind(body.name, body.roomId).run();
    return Response.json({ ok: true });
  }

  if (body.action === "create_channel") {
    const room = await env.DB.prepare("SELECT owner FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room || room.owner !== body.username) return Response.json({ error: "Owner only" }, { status: 403 });
    await env.DB.prepare("INSERT INTO channels (room_id, name, kind) VALUES (?, ?, ?)")
      .bind(body.roomId, body.name, body.kind).run();
    return Response.json({ ok: true });
  }

  if (body.action === "edit_channel") {
    const room = await env.DB.prepare("SELECT owner FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room || room.owner !== body.username) return Response.json({ error: "Owner only" }, { status: 403 });
    await env.DB.prepare("UPDATE channels SET name = ? WHERE id = ?").bind(body.name, body.channelId).run();
    return Response.json({ ok: true });
  }

  if (body.action === "delete_channel") {
    const room = await env.DB.prepare("SELECT owner FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room || room.owner !== body.username) return Response.json({ error: "Owner only" }, { status: 403 });
    await env.DB.prepare("DELETE FROM channels WHERE id = ?").bind(body.channelId).run();
    return Response.json({ ok: true });
  }

  if (body.action === "add_emoji") {
    const room = await env.DB.prepare("SELECT owner FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room || room.owner !== body.username) return Response.json({ error: "Owner only" }, { status: 403 });
    await env.DB.prepare("INSERT INTO emojis (room_id, name, image_url) VALUES (?, ?, ?)")
      .bind(body.roomId, body.name, body.imageUrl).run();
    return Response.json({ ok: true });
  }

  if (body.action === "delete_emoji") {
    await env.DB.prepare("DELETE FROM emojis WHERE id = ?").bind(body.emojiId).run();
    return Response.json({ ok: true });
  }

  if (body.action === "upload_bot") {
    const room = await env.DB.prepare("SELECT owner FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room || room.owner !== body.username) return Response.json({ error: "Owner only" }, { status: 403 });
    await env.DB.prepare(
      "INSERT INTO bots (room_id, username, display_name, tag, avatar_url, code, extra_files) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(
      body.roomId, body.botUsername, body.displayName || body.botUsername,
      (body.tag || "BOT").toUpperCase().slice(0, 8), body.avatarUrl || "", body.code, body.extraFiles || "{}"
    ).run();
    return Response.json({ ok: true });
  }

  if (body.action === "delete_bot") {
    await env.DB.prepare("DELETE FROM bots WHERE id = ?").bind(body.botId).run();
    return Response.json({ ok: true });
  }

  if (body.action === "invite_room") {
    const room = await env.DB.prepare("SELECT members FROM rooms WHERE id = ?").bind(body.roomId).first();
    const userExists = await env.DB.prepare("SELECT username FROM users WHERE username = ?").bind(body.invitee).first();
    if (!room || !userExists) return Response.json({ error: "User or server not found" }, { status: 404 });
    const updated = Array.from(new Set([...room.members.split(",").map((m) => m.trim()), body.invitee])).join(",");
    await env.DB.prepare("UPDATE rooms SET members = ? WHERE id = ?").bind(updated, body.roomId).run();
    return Response.json({ ok: true });
  }

  if (body.action === "server_command") {
    const room = await env.DB.prepare("SELECT * FROM rooms WHERE id = ?").bind(body.roomId).first();
    if (!room) return Response.json({ error: "Server not found" }, { status: 404 });
    const [cmd, ...args] = body.command.trim().split(/\s+/);
    const argStr = args.join(" ");

    if (cmd === "/commands" || cmd === "/help") {
      const { results: botRows } = await env.DB.prepare("SELECT username, display_name, code FROM bots WHERE room_id = ?")
        .bind(body.roomId).all();
      return Response.json({
        showCommands: true,
        isOwner: room.owner === body.sender,
        bots: botRows || [],
      });
    }

    if (room.owner !== body.sender) return Response.json({ error: "Owner only command." }, { status: 403 });

    if (cmd === "/kick") {
      const target = (args[0] || "").toLowerCase().replace(/^@/, "");
      if (!target || target === room.owner) return Response.json({ error: "Invalid target" }, { status: 400 });
      const filtered = room.members.split(",").map((m) => m.trim()).filter((m) => m && m !== target).join(",");
      await env.DB.prepare("UPDATE rooms SET members = ? WHERE id = ?").bind(filtered, body.roomId).run();
      return Response.json({ notice: `Kicked @${target}.` });
    }
    if (cmd === "/invite") {
      const target = (args[0] || "").toLowerCase().replace(/^@/, "");
      const u = await env.DB.prepare("SELECT username FROM users WHERE username = ?").bind(target).first();
      if (!u) return Response.json({ error: `User @${target} not found.` }, { status: 404 });
      const updated = Array.from(new Set([...room.members.split(",").map((m) => m.trim()), target])).join(",");
      await env.DB.prepare("UPDATE rooms SET members = ? WHERE id = ?").bind(updated, body.roomId).run();
      return Response.json({ notice: `Invited @${target}.` });
    }
    if (cmd === "/rename") {
      if (!argStr) return Response.json({ error: "Provide a name." }, { status: 400 });
      await env.DB.prepare("UPDATE rooms SET name = ? WHERE id = ?").bind(argStr, body.roomId).run();
      return Response.json({ notice: `Server renamed to "${argStr}".` });
    }
    if (cmd === "/clear") {
      if (body.channelId) await env.DB.prepare("DELETE FROM messages WHERE channel_id = ?").bind(body.channelId).run();
      else await env.DB.prepare("DELETE FROM messages WHERE room_id = ?").bind(body.roomId).run();
      return Response.json({ notice: "Messages cleared." });
    }
    return Response.json({ error: `Unknown command: ${cmd}. Type /commands` }, { status: 400 });
  }

  if (body.action === "send") {
    await env.DB.prepare(
      "INSERT INTO messages (sender, receiver, content, media_url, room_id, channel_id, bot_tag, bot_avatar, embed_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(
      body.sender, body.receiver || "", body.content || "", body.mediaUrl || "",
      body.roomId || null, body.channelId || null, body.botTag || "", body.botAvatar || "", body.embedJson || ""
    ).run();
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Invalid POST action" }, { status: 400 });
}
