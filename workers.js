const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DAEDELOS // BETA</title>
  <!-- PeerJS for WebRTC Audio, Video & Screen Sharing -->
  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>
  <!-- Lucide Icons -->
  <script src="https://unpkg.com/lucide@latest"></script>
  <style>
    :root {
      /* Default Crimson & Obsidian Red/Black Theme */
      --accent: #dc2626;
      --accent-hover: #ef4444;
      --accent-glow: rgba(220, 38, 38, 0.28);
      --bg-primary: #09090b;
      --bg-secondary: #111114;
      --bg-tertiary: #18181c;
      --bg-elevated: #202026;
      --border-color: #27272f;
      --text-primary: #f4f4f5;
      --text-muted: #a1a1aa;
      --success: #10b981;
      --danger: #ef4444;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    html, body { height: 100vh; height: 100dvh; max-width: 100vw; overflow: hidden; overflow-x: hidden; user-select: none; background: var(--bg-primary); color: var(--text-primary); }
    button, input, textarea, select { font-family: inherit; color: inherit; outline: none; }
    button { cursor: pointer; border: none; background: none; }

    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--border-color); border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--accent); }

    /* AUTH SCREEN */
    #auth-screen {
      position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
      background: radial-gradient(circle at 50% 20%, var(--accent-glow), var(--bg-primary) 65%);
      z-index: 100; padding: 16px; overflow-y: auto;
    }
    .auth-card {
      width: 440px; max-width: 100%; background: var(--bg-secondary); border: 1px solid var(--border-color);
      border-radius: 16px; padding: 32px; box-shadow: 0 25px 60px rgba(0,0,0,0.8); margin: auto;
    }
    .brand-badge {
      display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px;
      background: var(--accent-glow); color: var(--accent-hover); border: 1px solid var(--accent);
      border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; margin-bottom: 14px;
    }
    .auth-card h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; margin-bottom: 6px; }
    .auth-card p { color: var(--text-muted); font-size: 14px; margin-bottom: 24px; }
    .form-group { margin-bottom: 16px; }
    .form-group label { display: block; font-size: 12px; font-weight: 600; color: var(--text-muted); margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
    .input-box {
      width: 100%; background: var(--bg-primary); border: 1px solid var(--border-color);
      padding: 11px 14px; border-radius: 8px; font-size: 14px; transition: 0.15s;
    }
    .input-box:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
    .btn-primary {
      width: 100%; background: var(--accent); color: #fff; font-weight: 700; padding: 12px;
      border-radius: 8px; font-size: 14px; transition: 0.15s; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    }
    .btn-primary:hover { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary {
      background: var(--bg-elevated); border: 1px solid var(--border-color); color: var(--text-primary);
      padding: 9px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; transition: 0.15s;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .btn-secondary:hover { border-color: var(--accent); color: #fff; }
    .auth-switch { margin-top: 18px; text-align: center; font-size: 13px; color: var(--text-muted); }
    .auth-switch span { color: var(--accent-hover); font-weight: 600; cursor: pointer; }

    /* MAIN APP LAYOUT */
    #app-layout { display: none; height: 100vh; height: 100dvh; width: 100vw; max-width: 100vw; grid-template-columns: 72px 250px 1fr 240px; }

    /* 1. SERVER RAIL */
    .server-rail {
      background: var(--bg-primary); border-right: 1px solid var(--border-color);
      display: flex; flex-direction: column; align-items: center; padding: 12px 0; gap: 10px;
    }
    .rail-item {
      width: 48px; height: 48px; border-radius: 16px; background: var(--bg-tertiary);
      border: 1px solid var(--border-color); display: flex; align-items: center; justify-content: center;
      font-weight: 800; font-size: 16px; color: var(--text-primary); position: relative; transition: 0.2s;
      overflow: hidden;
    }
    .rail-item img { width: 100%; height: 100%; object-fit: cover; }
    .rail-item:hover, .rail-item.active {
      border-radius: 12px; background: var(--accent); border-color: var(--accent-hover); color: #fff;
      box-shadow: 0 0 18px var(--accent-glow);
    }
    .rail-divider { width: 32px; height: 2px; background: var(--border-color); border-radius: 2px; }

    /* 2. SIDEBAR */
    .sidebar {
      background: var(--bg-secondary); border-right: 1px solid var(--border-color);
      display: flex; flex-direction: column; justify-content: space-between; min-height: 0;
    }
    .sidebar-header {
      height: 54px; padding: 0 16px; border-bottom: 1px solid var(--border-color);
      display: flex; align-items: center; justify-content: space-between; font-weight: 700; font-size: 15px;
    }
    .sidebar-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 8px; }
    .section-label {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;
      color: var(--text-muted); padding: 8px 8px 6px; display: flex; align-items: center; justify-content: space-between;
    }
    .nav-item {
      display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 8px;
      color: var(--text-muted); font-size: 14px; font-weight: 500; margin-bottom: 2px; transition: 0.15s;
    }
    .nav-item:hover { background: var(--bg-tertiary); color: var(--text-primary); }
    .nav-item.active { background: var(--accent-glow); color: #fff; border-left: 3px solid var(--accent); }

    /* User Footer Dock */
    .user-dock {
      background: var(--bg-primary); border-top: 1px solid var(--border-color);
      padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0;
    }
    .user-mini { display: flex; align-items: center; gap: 10px; cursor: pointer; min-width: 0; flex: 1; }
    .avatar {
      width: 36px; height: 36px; border-radius: 50%; background: var(--accent);
      display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px;
      position: relative; flex-shrink: 0; overflow: hidden; border: 1px solid var(--border-color);
    }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .status-dot {
      width: 10px; height: 10px; border-radius: 50%; background: var(--success);
      border: 2px solid var(--bg-primary); position: absolute; bottom: 0; right: 0;
    }
    .status-dot.offline { background: #52525b; }

    /* 3. CENTER WORKSPACE */
    .workspace { background: var(--bg-tertiary); display: flex; flex-direction: column; min-width: 0; min-height: 0; position: relative; }
    .topbar {
      height: 54px; min-height: 54px; padding: 0 16px; border-bottom: 1px solid var(--border-color);
      background: var(--bg-secondary); display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0;
    }
    .topbar-title { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; min-width: 0; flex: 1; }
    #topbar-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .topbar-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }

    /* ACTIVE CALL / SCREENSHARE STAGE */
    #call-stage {
      display: none; background: #050507; border-bottom: 1px solid var(--border-color);
      padding: 14px 16px; flex-direction: column; gap: 12px; flex-shrink: 0;
    }
    .video-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 12px; max-height: 320px; overflow-y: auto;
    }
    .video-tile {
      background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 12px;
      position: relative; overflow: hidden; aspect-ratio: 16/9; display: flex; align-items: center; justify-content: center;
    }
    .video-tile video { width: 100%; height: 100%; object-fit: contain; background: #000; }
    .video-label {
      position: absolute; bottom: 10px; left: 10px; background: rgba(0,0,0,0.75);
      padding: 4px 10px; border-radius: 6px; font-size: 12px; font-weight: 600;
    }
    .call-controls { display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap; }
    .ctrl-btn {
      width: 42px; height: 42px; border-radius: 50%; background: var(--bg-elevated);
      border: 1px solid var(--border-color); display: flex; align-items: center; justify-content: center;
      transition: 0.15s;
    }
    .ctrl-btn:hover { border-color: var(--accent); }
    .ctrl-btn.active { background: var(--accent); color: #fff; }
    .ctrl-btn.hangup { background: #dc2626; color: #fff; border-color: #ef4444; }

    /* MESSAGES FEED */
    #chat-view { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 0; width: 100%; }
    .messages-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 14px; user-select: text; -webkit-overflow-scrolling: touch; }
    .msg-row { display: flex; gap: 12px; align-items: flex-start; }
    .msg-body { flex: 1; min-width: 0; }
    .msg-header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 3px; flex-wrap: wrap; }
    .msg-author { font-weight: 700; font-size: 14px; cursor: pointer; }
    .msg-author:hover { color: var(--accent-hover); text-decoration: underline; }
    .msg-time { font-size: 11px; color: var(--text-muted); }
    .msg-text { font-size: 14px; line-height: 1.45; color: var(--text-primary); word-wrap: break-word; overflow-wrap: anywhere; }
    .chat-input-wrap { padding: 12px 16px; background: var(--bg-secondary); border-top: 1px solid var(--border-color); flex-shrink: 0; }
    .chat-form {
      display: flex; align-items: center; gap: 10px; background: var(--bg-primary);
      border: 1px solid var(--border-color); border-radius: 10px; padding: 6px 10px;
    }
    .chat-form:focus-within { border-color: var(--accent); }
    .chat-form input { flex: 1; min-width: 0; background: transparent; border: none; padding: 8px 4px; font-size: 14px; }

    /* FRIENDS DASHBOARD VIEW */
    #friends-view { display: none; flex: 1 1 auto; min-height: 0; width: 100%; overflow-y: auto; padding: 24px; -webkit-overflow-scrolling: touch; }
    .friend-card {
      display: flex; align-items: center; justify-content: space-between; padding: 12px 16px;
      background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 10px; margin-bottom: 8px; gap: 10px; flex-wrap: wrap;
    }

    /* 4. RIGHT MEMBER & PROFILE INSPECTOR */
    .right-panel {
      background: var(--bg-secondary); border-left: 1px solid var(--border-color);
      padding: 14px; overflow-y: auto; min-height: 0; -webkit-overflow-scrolling: touch;
    }

    /* MOBILE MODE (< 700px or toggled) */
    .mobile-drawer-backdrop {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72);
      z-index: 140; display: none;
    }
    .mobile-drawer-backdrop.open { display: block; }
    .mobile-only-btn { display: none; }

    body.mobile-mode #app-layout {
      display: flex !important;
      flex-direction: column !important;
      height: 100vh;
      height: 100dvh;
      width: 100vw;
      max-width: 100vw;
      overflow: hidden;
    }
    body.mobile-mode .server-rail {
      position: fixed !important; top: 0; left: 0; bottom: 0; width: 72px; z-index: 150;
      transform: translateX(-100%); transition: transform 0.2s ease;
    }
    body.mobile-mode .sidebar {
      position: fixed !important; top: 0; left: 0; bottom: 0; width: min(84vw, 310px); z-index: 150;
      transform: translateX(-100%); transition: transform 0.2s ease;
    }
    body.mobile-mode.drawer-rail-open .server-rail { transform: translateX(0) !important; }
    body.mobile-mode.drawer-sidebar-open .sidebar { transform: translateX(0) !important; }
    body.mobile-mode .workspace {
      flex: 1 1 auto !important;
      width: 100% !important;
      max-width: 100vw !important;
      min-width: 0 !important;
      min-height: 0 !important;
      display: flex !important;
      flex-direction: column !important;
    }
    body.mobile-mode .right-panel {
      position: fixed !important; top: 0; right: 0; bottom: 0; width: min(84vw, 290px); z-index: 150;
      transform: translateX(100%); transition: transform 0.2s ease;
    }
    body.mobile-mode.drawer-members-open .right-panel { transform: translateX(0) !important; }
    body.mobile-mode .mobile-only-btn { display: inline-flex !important; align-items: center; justify-content: center; flex-shrink: 0; }
    body.mobile-mode .topbar { padding: 0 10px; gap: 6px; width: 100%; max-width: 100vw; overflow: hidden; }
    body.mobile-mode .topbar-title { min-width: 0; flex: 1; font-size: 14px; gap: 6px; }
    body.mobile-mode #topbar-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    body.mobile-mode .topbar-actions { flex-wrap: nowrap; gap: 4px; flex-shrink: 0; }
    body.mobile-mode .topbar-actions .btn-secondary { padding: 6px 8px; font-size: 12px; }
    body.mobile-mode #friends-view {
      flex: 1 1 auto;
      min-height: 0;
      width: 100%;
      padding: 16px 14px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
    }
    body.mobile-mode #friends-view form { flex-direction: column; }
    body.mobile-mode #friends-view form .btn-primary { width: 100% !important; padding: 10px 16px !important; }
    body.mobile-mode #chat-view {
      flex: 1 1 auto;
      min-height: 0;
      width: 100%;
    }
    body.mobile-mode .messages-list { padding: 14px 12px; }
    body.mobile-mode .chat-input-wrap { padding: 10px 12px; }
    body.mobile-mode .video-grid { grid-template-columns: 1fr; max-height: 220px; }

    @media (max-width: 699px) {
      .mobile-only-btn { display: inline-flex; align-items: center; justify-content: center; }
    }

    /* MODALS */
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.75); backdrop-filter: blur(4px);
      display: none; align-items: center; justify-content: center; z-index: 200; padding: 12px;
    }
    .modal {
      width: 480px; max-width: 96vw; background: var(--bg-secondary); border: 1px solid var(--border-color);
      border-radius: 16px; overflow: hidden; box-shadow: 0 24px 60px rgba(0,0,0,0.85);
    }
    .modal-header {
      padding: 16px 20px; border-bottom: 1px solid var(--border-color);
      display: flex; align-items: center; justify-content: space-between; font-weight: 700;
    }
    .modal-body { padding: 20px; max-height: 80vh; overflow-y: auto; -webkit-overflow-scrolling: touch; }

    .profile-banner { height: 110px; background: #8b0000; background-size: cover; background-position: center; position: relative; }
    .profile-avatar-lg {
      width: 76px; height: 76px; border-radius: 50%; border: 4px solid var(--bg-secondary);
      background: var(--accent); position: absolute; bottom: -38px; left: 20px;
      display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 800; overflow: hidden;
    }
    .profile-avatar-lg img { width: 100%; height: 100%; object-fit: cover; }
    .profile-info { padding: 46px 20px 20px; }
    .meta-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
      margin-bottom: 14px;
    }
    .meta-box {
      background: var(--bg-primary); border: 1px solid var(--border-color);
      border-radius: 8px; padding: 9px 11px;
    }
    .meta-label {
      font-size: 10px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.6px; color: var(--text-muted); margin-bottom: 2px;
    }
    .meta-value {
      font-size: 13px; font-weight: 600; color: var(--text-primary); word-break: break-word;
    }
    .custom-field-row {
      display: flex; gap: 8px; align-items: center; margin-bottom: 8px; flex-wrap: wrap;
    }

    .color-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 520px) {
      .color-grid { grid-template-columns: 1fr; }
      .meta-grid { grid-template-columns: 1fr; }
    }
    .color-picker-row {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      background: var(--bg-primary); border: 1px solid var(--border-color); padding: 8px 12px; border-radius: 8px;
    }
    .preset-pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .preset-pill {
      padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 600;
      border: 1px solid var(--border-color); background: var(--bg-primary);
    }
    .preset-pill:hover { border-color: var(--accent); }

    #incoming-call-modal .modal { width: 360px; text-align: center; border-color: var(--accent); }
    .toast-msg {
      position: fixed; bottom: 20px; right: 20px; left: 20px; max-width: 420px; margin-left: auto; z-index: 300;
      background: var(--bg-elevated); border: 1px solid var(--accent); color: var(--text-primary);
      padding: 10px 16px; border-radius: 10px; font-size: 13px; font-weight: 600;
      box-shadow: 0 12px 30px rgba(0,0,0,0.6); display: none; align-items: center; gap: 8px;
    }
  </style>
</head>
<body>

  <div class="toast-msg" id="toast-msg"></div>

  <!-- AUTHENTICATION SCREEN -->
  <div id="auth-screen">
    <div class="auth-card">
      <div class="brand-badge">DAEDELOS // BETA v0.5</div>
      <h1 id="auth-title">Welcome to Daedelos</h1>
      <p id="auth-subtitle">Custom accounts, extra profile fields, servers, DMs, voice, video &amp; screen share.</p>
      <form id="auth-form">
        <div class="form-group">
          <label>Username</label>
          <input class="input-box" id="auth-username" placeholder="e.g. shadesvr" required />
        </div>
        <div class="form-group" id="display-name-group" style="display:none;">
          <label>Display Name</label>
          <input class="input-box" id="auth-displayname" placeholder="How others see you" />
        </div>
        <div class="form-group" id="custom-bio-group" style="display:none;">
          <label>Initial Bio</label>
          <input class="input-box" id="auth-bio" placeholder="Tell others about your account" />
        </div>
        <div class="form-group" id="initial-role-group" style="display:none;">
          <label>Role / Title (Optional)</label>
          <input class="input-box" id="auth-role" placeholder="e.g. Developer, Producer, Builder" />
        </div>
        <div class="form-group">
          <label>Password</label>
          <input class="input-box" id="auth-password" type="password" placeholder="••••••••" required />
        </div>
        <div id="auth-error" style="color:var(--danger);font-size:13px;margin-bottom:12px;"></div>
        <button class="btn-primary" type="submit" id="auth-submit-btn">Sign In</button>
      </form>
      <div class="auth-switch">
        <span id="auth-toggle-text">Need a Daedelos account? Create one</span>
      </div>
    </div>
  </div>

  <div class="mobile-drawer-backdrop" id="mobile-drawer-backdrop" onclick="closeMobileDrawers()"></div>

  <!-- MAIN APPLICATION -->
  <div id="app-layout">
    <!-- 1. Server Rail -->
    <div class="server-rail" id="server-rail">
      <button class="rail-item active" id="home-btn" title="Home & Direct Messages" onclick="switchToHome()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
      </button>
      <div class="rail-divider"></div>
      <div id="server-list" style="display:flex;flex-direction:column;gap:10px;"></div>
      <button class="rail-item" title="Create or Join Server" onclick="openModal('server-modal')">
        <i data-lucide="plus"></i>
      </button>
    </div>

    <!-- 2. Left Sidebar -->
    <div class="sidebar">
      <div class="sidebar-header">
        <span id="sidebar-title">Daedelos Home</span>
        <button id="invite-copy-btn" style="display:none;" title="Copy Invite Code" onclick="copyInviteCode()">
          <i data-lucide="share-2" style="width:16px;"></i>
        </button>
      </div>

      <div class="sidebar-scroll" id="sidebar-content"></div>

      <div class="user-dock">
        <div class="user-mini" onclick="openProfileModal(state.user)">
          <div class="avatar" id="dock-avatar">
            <span id="dock-initials">D</span>
            <div class="status-dot"></div>
          </div>
          <div style="min-width:0;">
            <div id="dock-displayname" style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">User</div>
            <div id="dock-username" style="font-size:11px;color:var(--text-muted);">@user</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button class="btn-secondary" style="padding:7px;" title="Account, Profile & Theme Settings" onclick="openSettingsModal()">
            <i data-lucide="settings" style="width:16px;height:16px;"></i>
          </button>
        </div>
      </div>
    </div>

    <!-- 3. Main Center Workspace -->
    <div class="workspace">
      <div class="topbar">
        <div class="topbar-title">
          <button type="button" class="btn-secondary mobile-only-btn" style="padding:7px;" title="Servers" onclick="toggleMobileDrawer('rail')">
            <i data-lucide="layers" style="width:16px;height:16px;"></i>
          </button>
          <button type="button" class="btn-secondary mobile-only-btn" style="padding:7px;" title="Channels &amp; DMs" onclick="toggleMobileDrawer('sidebar')">
            <i data-lucide="menu" style="width:16px;height:16px;"></i>
          </button>
          <i data-lucide="hash" id="topbar-icon" style="width:18px;color:var(--accent);flex-shrink:0;"></i>
          <span id="topbar-name">Friends</span>
        </div>
        <div class="topbar-actions" id="topbar-actions"></div>
        <button type="button" class="btn-secondary mobile-only-btn" style="padding:7px;" title="Members" onclick="toggleMobileDrawer('members')">
          <i data-lucide="users" style="width:16px;height:16px;"></i>
        </button>
      </div>

      <!-- Active WebRTC / PeerJS Stage -->
      <div id="call-stage">
        <div class="video-grid" id="video-grid"></div>
        <div class="call-controls">
          <button class="ctrl-btn active" id="btn-mic" title="Toggle Microphone" onclick="toggleMic()">
            <i data-lucide="mic"></i>
          </button>
          <button class="ctrl-btn" id="btn-cam" title="Toggle Camera" onclick="toggleCamera()">
            <i data-lucide="video"></i>
          </button>
          <button class="ctrl-btn" id="btn-screen" title="Share Screen" onclick="toggleScreenShare()">
            <i data-lucide="monitor-up"></i>
          </button>
          <button class="ctrl-btn hangup" title="Disconnect Call" onclick="endActiveCall()">
            <i data-lucide="phone-off"></i>
          </button>
        </div>
      </div>

      <!-- Friends View -->
      <div id="friends-view">
        <div style="max-width:680px;margin:0 auto;">
          <h3 style="margin-bottom:8px;">Add Friend</h3>
          <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">Add any registered account on this site by username.</p>
          <form onsubmit="sendFriendRequest(event)" style="display:flex;gap:10px;margin-bottom:28px;">
            <input class="input-box" id="add-friend-input" placeholder="Username (e.g. alex)" required />
            <button class="btn-primary" style="width:auto;padding:0 20px;" type="submit">Add Friend</button>
          </form>

          <div id="incoming-requests-section" style="margin-bottom:24px;"></div>
          <h4 class="section-label" style="padding-left:0;margin-bottom:10px;">Friends</h4>
          <div id="friends-list-container"></div>
        </div>
      </div>

      <!-- Chat View -->
      <div id="chat-view">
        <div class="messages-list" id="messages-list"></div>
        <div class="chat-input-wrap">
          <form class="chat-form" onsubmit="sendChatMessage(event)">
            <input id="chat-input" placeholder="Message..." autocomplete="off" />
            <button type="submit" class="btn-primary" style="width:auto;padding:8px 14px;flex-shrink:0;">
              <i data-lucide="send" style="width:15px;height:15px;"></i>
            </button>
          </form>
        </div>
      </div>
    </div>

    <!-- 4. Right Members / Info Sidebar -->
    <div class="right-panel" id="right-panel">
      <div class="section-label">Accounts &amp; Members</div>
      <div id="members-list"></div>
    </div>
  </div>

  <!-- MODAL: USER PROFILE VIEWER -->
  <div class="modal-backdrop" id="profile-modal" onclick="if(event.target===this)closeModal('profile-modal')">
    <div class="modal">
      <div class="profile-banner" id="view-profile-banner">
        <button onclick="closeModal('profile-modal')" style="position:absolute;top:12px;right:12px;background:rgba(0,0,0,0.6);padding:6px;border-radius:50%;color:#fff;">
          <i data-lucide="x" style="width:16px;height:16px;"></i>
        </button>
        <div class="profile-avatar-lg" id="view-profile-avatar"></div>
      </div>
      <div class="profile-info">
        <h2 id="view-profile-displayname" style="font-size:20px;">Display Name</h2>
        <div id="view-profile-username" style="font-size:13px;color:var(--text-muted);margin-bottom:6px;">@username</div>
        <div id="view-profile-pronouns" style="font-size:12px;color:var(--accent-hover);font-weight:600;margin-bottom:12px;"></div>
        <div class="meta-grid" id="view-profile-meta-grid"></div>
        <div class="section-label" style="padding-left:0;">About Me</div>
        <p id="view-profile-bio" style="font-size:14px;line-height:1.5;background:var(--bg-primary);padding:12px;border-radius:8px;border:1px solid var(--border-color);margin-bottom:12px;"></p>
        <div id="view-profile-custom-fields" style="margin-bottom:16px;"></div>
        <div id="view-profile-actions" style="display:flex;gap:10px;"></div>
      </div>
    </div>
  </div>

  <!-- MODAL: SETTINGS (CUSTOM ACCOUNT INFO, PROFILE & COLOR SCHEME) -->
  <div class="modal-backdrop" id="settings-modal" onclick="if(event.target===this)closeModal('settings-modal')">
    <div class="modal" style="width:560px;">
      <div class="modal-header">
        <span>Account, Profile &amp; Theme Settings</span>
        <button onclick="closeModal('settings-modal')"><i data-lucide="x"></i></button>
      </div>
      <div class="modal-body">
        <h4 style="margin-bottom:12px;color:var(--accent-hover);">1. Custom Account &amp; Profile Info</h4>
        <div class="form-group">
          <label>Display Name</label>
          <input class="input-box" id="set-displayname" />
        </div>
        <div class="form-group">
          <label>Pronouns / Tagline</label>
          <input class="input-box" id="set-pronouns" placeholder="e.g. he/him • Builder" />
        </div>
        <div class="form-group">
          <label>Role / Title</label>
          <input class="input-box" id="set-role" placeholder="e.g. Lead Builder, Audio Producer" />
        </div>
        <div class="form-group">
          <label>Location / Timezone</label>
          <input class="input-box" id="set-location" placeholder="e.g. EST / UTC-5" />
        </div>
        <div class="form-group">
          <label>Website / Portfolio URL</label>
          <input class="input-box" id="set-website" placeholder="https://..." />
        </div>
        <div class="form-group">
          <label>Birthday / Join Note</label>
          <input class="input-box" id="set-birthday" placeholder="e.g. Dec 13" />
        </div>
        <div class="form-group">
          <label>Custom Status Note</label>
          <input class="input-box" id="set-status-note" placeholder="What are you working on?" />
        </div>

        <div class="form-group">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <label style="margin-bottom:0;">Extra Custom Account Fields (Label + Value)</label>
            <button type="button" class="btn-secondary" style="padding:5px 10px;font-size:12px;" onclick="addCustomFieldRow()">+ Add Field</button>
          </div>
          <div id="set-custom-fields-list"></div>
        </div>

        <div class="form-group">
          <label>Profile Picture URL (or upload image)</label>
          <div style="display:flex;gap:8px;">
            <input class="input-box" id="set-avatar-url" placeholder="https://... or choose file" />
            <label class="btn-secondary" style="cursor:pointer;white-space:nowrap;">
              Upload <input type="file" accept="image/*" hidden onchange="encodeImageFile(this, 'set-avatar-url')" />
            </label>
          </div>
        </div>
        <div class="form-group">
          <label>Profile Banner URL (or upload image)</label>
          <div style="display:flex;gap:8px;">
            <input class="input-box" id="set-banner-url" placeholder="https://... or choose file" />
            <label class="btn-secondary" style="cursor:pointer;white-space:nowrap;">
              Upload <input type="file" accept="image/*" hidden onchange="encodeImageFile(this, 'set-banner-url')" />
            </label>
          </div>
        </div>
        <div class="form-group">
          <label>Banner Fallback Color</label>
          <input type="color" id="set-banner-color" value="#8b0000" style="width:100%;height:38px;background:var(--bg-primary);border:1px solid var(--border-color);border-radius:8px;" />
        </div>
        <div class="form-group">
          <label>Bio</label>
          <textarea class="input-box" id="set-bio" rows="3"></textarea>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-color);margin:20px 0;" />

        <h4 style="margin-bottom:8px;color:var(--accent-hover);">2. Color Scheme Customizer</h4>
        <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">Default is Daedelos Crimson &amp; Black. Saved directly to your account.</p>
        <div class="preset-pills">
          <button type="button" class="preset-pill" onclick="applyThemePreset('crimson')">Crimson &amp; Black (Default)</button>
          <button type="button" class="preset-pill" onclick="applyThemePreset('bloodmoon')">Blood Moon</button>
          <button type="button" class="preset-pill" onclick="applyThemePreset('cybercyan')">Cyber Cyan</button>
          <button type="button" class="preset-pill" onclick="applyThemePreset('emerald')">Emerald Matrix</button>
          <button type="button" class="preset-pill" onclick="applyThemePreset('amethyst')">Royal Amethyst</button>
        </div>

        <div class="color-grid" style="margin-bottom:20px;">
          <div class="color-picker-row"><span>Accent Primary</span><input type="color" id="thm-accent" oninput="previewThemeFromInputs()" /></div>
          <div class="color-picker-row"><span>Accent Hover</span><input type="color" id="thm-accentHover" oninput="previewThemeFromInputs()" /></div>
          <div class="color-picker-row"><span>Background Base</span><input type="color" id="thm-bgPrimary" oninput="previewThemeFromInputs()" /></div>
          <div class="color-picker-row"><span>Sidebar Surface</span><input type="color" id="thm-bgSecondary" oninput="previewThemeFromInputs()" /></div>
          <div class="color-picker-row"><span>Chat Surface</span><input type="color" id="thm-bgTertiary" oninput="previewThemeFromInputs()" /></div>
          <div class="color-picker-row"><span>Primary Text</span><input type="color" id="thm-textPrimary" oninput="previewThemeFromInputs()" /></div>
        </div>

        <div class="color-picker-row" style="margin-bottom:20px;">
          <div>
            <div style="font-size:13px;font-weight:600;">Mobile Mode</div>
            <div style="font-size:11px;color:var(--text-muted);">Auto-enabled under 700px width, or override manually</div>
          </div>
          <select id="set-mobile-mode" class="input-box" style="width:auto;padding:6px 10px;font-size:12px;" onchange="applyMobileModePreference(this.value)">
            <option value="auto">Auto (&lt; 700px)</option>
            <option value="on">Force Mobile</option>
            <option value="off">Force Desktop</option>
          </select>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-color);margin:20px 0;" />

        <h4 style="margin-bottom:8px;color:var(--accent-hover);">3. Account Backup &amp; Restore</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;">
          <button type="button" class="btn-secondary" onclick="exportAccountBackup()">Export Account JSON</button>
          <label class="btn-secondary" style="cursor:pointer;">
            Import Account JSON <input type="file" accept="application/json" hidden onchange="importAccountBackup(this)" />
          </label>
        </div>

        <div style="display:flex;gap:10px;">
          <button class="btn-primary" onclick="saveProfileAndSettings()">Save to Account</button>
          <button class="btn-secondary" onclick="logout()">Log Out</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CREATE / JOIN SERVER -->
  <div class="modal-backdrop" id="server-modal" onclick="if(event.target===this)closeModal('server-modal')">
    <div class="modal">
      <div class="modal-header">
        <span>Create or Join a Server</span>
        <button onclick="closeModal('server-modal')"><i data-lucide="x"></i></button>
      </div>
      <div class="modal-body">
        <h4 style="margin-bottom:10px;">Create New Server</h4>
        <div class="form-group">
          <label>Server Name</label>
          <input class="input-box" id="new-server-name" placeholder="e.g. Daedelos HQ" />
        </div>
        <div class="form-group">
          <label>Server Icon URL (Optional)</label>
          <input class="input-box" id="new-server-icon" placeholder="https://..." />
        </div>
        <button class="btn-primary" onclick="createServer()" style="margin-bottom:20px;">Create Server</button>

        <hr style="border:none;border-top:1px solid var(--border-color);margin-bottom:16px;" />
        <h4 style="margin-bottom:10px;">Join via Invite Code</h4>
        <div style="display:flex;gap:10px;">
          <input class="input-box" id="join-server-code" placeholder="e.g. DAEDELOS or DDL-XXXXXX" />
          <button class="btn-secondary" onclick="joinServer()">Join</button>
        </div>
      </div>
    </div>
  </div>

  <!-- MODAL: CREATE CHANNEL -->
  <div class="modal-backdrop" id="channel-modal" onclick="if(event.target===this)closeModal('channel-modal')">
    <div class="modal" style="width:380px;">
      <div class="modal-header">
        <span>Create Channel</span>
        <button onclick="closeModal('channel-modal')"><i data-lucide="x"></i></button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Channel Name</label>
          <input class="input-box" id="new-channel-name" placeholder="e.g. general" />
        </div>
        <div class="form-group">
          <label>Channel Type</label>
          <select class="input-box" id="new-channel-type">
            <option value="text">Text Channel</option>
            <option value="voice">Voice / Video / Screen Share</option>
          </select>
        </div>
        <button class="btn-primary" onclick="createChannel()">Create Channel</button>
      </div>
    </div>
  </div>

  <!-- MODAL: INCOMING CALL -->
  <div class="modal-backdrop" id="incoming-call-modal">
    <div class="modal">
      <div class="modal-body" style="padding:28px;">
        <div class="brand-badge">INCOMING CALL</div>
        <h2 id="caller-name" style="margin-bottom:6px;">Friend is calling...</h2>
        <p id="caller-mode" style="color:var(--text-muted);font-size:13px;margin-bottom:22px;">Voice &amp; Video Ready</p>
        <div style="display:flex;justify-content:center;gap:16px;">
          <button class="btn-primary" style="background:var(--success);width:auto;padding:10px 22px;" onclick="acceptIncomingCall()">
            <i data-lucide="phone"></i> Accept
          </button>
          <button class="btn-primary" style="background:var(--danger);width:auto;padding:10px 22px;" onclick="rejectIncomingCall()">
            <i data-lucide="phone-off"></i> Decline
          </button>
        </div>
      </div>
    </div>
  </div>

  <script>
    // =========================================================================
    // STORAGE LAYER: PER-ACCOUNT RECORDS + CROSS-TAB BROADCAST SYNC
    // =========================================================================
    const STORAGE_KEY = "daedelos_accounts_store_v1";
    const SESSION_KEY = "daedelos_active_username";
    const broadcast = ("BroadcastChannel" in window) ? new BroadcastChannel("daedelos_live_sync") : null;

    const THEME_PRESETS = {
      crimson: { accent: "#dc2626", accentHover: "#ef4444", bgPrimary: "#09090b", bgSecondary: "#111114", bgTertiary: "#18181c", textPrimary: "#f4f4f5" },
      bloodmoon: { accent: "#991b1b", accentHover: "#dc2626", bgPrimary: "#050202", bgSecondary: "#0e0606", bgTertiary: "#160a0a", textPrimary: "#fef2f2" },
      cybercyan: { accent: "#06b6d4", accentHover: "#22d3ee", bgPrimary: "#080c10", bgSecondary: "#0f172a", bgTertiary: "#1e293b", textPrimary: "#f8fafc" },
      emerald: { accent: "#10b981", accentHover: "#34d399", bgPrimary: "#060b09", bgSecondary: "#0d1612", bgTertiary: "#14221c", textPrimary: "#ecfdf5" },
      amethyst: { accent: "#9333ea", accentHover: "#a855f7", bgPrimary: "#09070d", bgSecondary: "#130f1c", bgTertiary: "#1c1629", textPrimary: "#faf5ff" }
    };

    function createDefaultStore() {
      const now = Date.now();
      return {
        users: {},
        servers: [
          {
            id: "srv_daedelos_hq",
            name: "Daedelos HQ",
            icon_url: "",
            banner_color: "#b91c1c",
            invite_code: "DAEDELOS",
            owner_username: "system",
            members: [],
            channels: [
              { id: "chn_hq_general", name: "general", type: "text" },
              { id: "chn_hq_voice", name: "Lounge Voice & Screen", type: "voice" }
            ]
          }
        ],
        messages: {
          "chn_hq_general": [
            {
              id: "msg_welcome_1",
              sender_username: "system",
              display_name: "Daedelos",
              avatar_url: "",
              content: "Welcome to Daedelos Beta. Create a custom account, customize your profile and theme, add friends, and start chatting or calling.",
              created_at: now
            }
          ]
        }
      };
    }

    function loadStore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const initial = createDefaultStore();
          saveStore(initial, false);
          return initial;
        }
        const parsed = JSON.parse(raw);
        parsed.users = parsed.users || {};
        parsed.servers = parsed.servers || createDefaultStore().servers;
        parsed.messages = parsed.messages || {};
        return parsed;
      } catch {
        return createDefaultStore();
      }
    }

    function saveStore(store, notifyTabs = true) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      if (notifyTabs && broadcast) {
        broadcast.postMessage({ type: "store_updated" });
      }
    }

    async function hashPassword(password) {
      const data = new TextEncoder().encode(password + "::daedelos-local-account-v1");
      const digest = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
    }

    // =========================================================================
    // GLOBAL APP STATE
    // =========================================================================
    const state = {
      store: loadStore(),
      user: null,
      isRegisterMode: false,
      viewMode: "home",
      subView: "friends",
      activeServer: null,
      activeChannel: null,
      activeDmUser: null,
      activeRoomId: null,
      onlineUsers: {},
      peer: null,
      myPeerId: "",
      localStream: null,
      screenStream: null,
      activeCalls: [],
      pendingCallInvite: null,
      micEnabled: true,
      camEnabled: false,
      screenEnabled: false
    };

    // =========================================================================
    // MOBILE MODE (< 700px) & DRAWERS
    // =========================================================================
    function getMobileModePreference() {
      return localStorage.getItem("daedelos_mobile_mode") || "auto";
    }

    function syncMobileMode() {
      const pref = getMobileModePreference();
      const isMobile = pref === "on" ? true : pref === "off" ? false : window.innerWidth < 700;
      document.body.classList.toggle("mobile-mode", isMobile);
      if (!isMobile) closeMobileDrawers();
      const sel = document.getElementById("set-mobile-mode");
      if (sel && sel.value !== pref) sel.value = pref;
    }

    function applyMobileModePreference(pref) {
      localStorage.setItem("daedelos_mobile_mode", pref);
      syncMobileMode();
      lucide.createIcons();
    }

    function toggleMobileDrawer(which) {
      const cls = \`drawer-\${which}-open\`;
      const willOpen = !document.body.classList.contains(cls);
      closeMobileDrawers();
      if (willOpen) {
        document.body.classList.add(cls);
        document.getElementById("mobile-drawer-backdrop")?.classList.add("open");
      }
    }

    function closeMobileDrawers() {
      document.body.classList.remove("drawer-rail-open", "drawer-sidebar-open", "drawer-members-open");
      document.getElementById("mobile-drawer-backdrop")?.classList.remove("open");
    }

    window.addEventListener("resize", syncMobileMode);
    syncMobileMode();

    // =========================================================================
    // AUTHENTICATION & CUSTOM ACCOUNT CREATION
    // =========================================================================
    window.addEventListener("DOMContentLoaded", () => {
      lucide.createIcons();
      const savedUsername = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      if (savedUsername && state.store.users[savedUsername]) {
        state.user = state.store.users[savedUsername];
        bootApp();
      }
    });

    if (broadcast) {
      broadcast.onmessage = (event) => {
        if (event.data?.type === "store_updated") {
          state.store = loadStore();
          if (!state.user) return;
          const freshUser = state.store.users[state.user.username];
          if (freshUser) {
            state.user = freshUser;
            applyTheme(freshUser.theme);
            renderUserDock();
          }
          renderServersRail();
          renderFriendsView();
          renderMembersList();
          if (state.viewMode === "home") renderHomeSidebar();
          else if (state.activeServer) {
            const updatedSrv = state.store.servers.find(s => s.id === state.activeServer.id);
            if (updatedSrv) {
              state.activeServer = updatedSrv;
              renderServerSidebar();
            }
          }
          if (state.subView === "chat" && state.activeRoomId) {
            renderMessages(state.store.messages[state.activeRoomId] || []);
          }
        }
      };
    }

    document.getElementById("auth-toggle-text").onclick = () => {
      state.isRegisterMode = !state.isRegisterMode;
      document.getElementById("auth-title").textContent = state.isRegisterMode ? "Create Daedelos Account" : "Welcome to Daedelos";
      document.getElementById("auth-submit-btn").textContent = state.isRegisterMode ? "Create Account" : "Sign In";
      document.getElementById("display-name-group").style.display = state.isRegisterMode ? "block" : "none";
      document.getElementById("custom-bio-group").style.display = state.isRegisterMode ? "block" : "none";
      document.getElementById("initial-role-group").style.display = state.isRegisterMode ? "block" : "none";
      document.getElementById("auth-toggle-text").textContent = state.isRegisterMode
        ? "Already have an account? Sign In"
        : "Need a Daedelos account? Create one";
    };

    document.getElementById("auth-form").onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("auth-error");
      errEl.textContent = "";

      const username = document.getElementById("auth-username").value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      const password = document.getElementById("auth-password").value;
      const displayName = (document.getElementById("auth-displayname").value || username).trim();
      const bio = (document.getElementById("auth-bio").value || "Custom Daedelos account.").trim();
      const role = (document.getElementById("auth-role").value || "").trim();

      if (username.length < 2 || password.length < 3) {
        errEl.textContent = "Use a username with 2+ characters and a password with 3+ characters.";
        return;
      }

      const pwHash = await hashPassword(password);
      state.store = loadStore();

      if (state.isRegisterMode) {
        if (state.store.users[username]) {
          errEl.textContent = "That username already exists.";
          return;
        }
        const newAccount = {
          id: "usr_" + username + "_" + Math.random().toString(36).slice(2, 7),
          username,
          display_name: displayName,
          pronouns: "",
          role,
          location: "",
          website: "",
          birthday: "",
          custom_fields: [],
          status_note: "Online",
          password_hash: pwHash,
          avatar_url: "",
          banner_url: "",
          banner_color: "#8b0000",
          bio,
          theme: { ...THEME_PRESETS.crimson },
          friends: [],
          incoming_requests: [],
          created_at: Date.now()
        };
        state.store.users[username] = newAccount;
        const hq = state.store.servers.find(s => s.id === "srv_daedelos_hq");
        if (hq && !hq.members.includes(username)) hq.members.push(username);
        saveStore(state.store);
        state.user = newAccount;
      } else {
        const existing = state.store.users[username];
        if (!existing || existing.password_hash !== pwHash) {
          errEl.textContent = "Invalid username or password.";
          return;
        }
        state.user = existing;
      }

      sessionStorage.setItem(SESSION_KEY, username);
      localStorage.setItem(SESSION_KEY, username);
      bootApp();
    };

    // =========================================================================
    // BOOT, THEME & PEERJS
    // =========================================================================
    function bootApp() {
      document.getElementById("auth-screen").style.display = "none";
      document.getElementById("app-layout").style.display = "grid";

      applyTheme(state.user.theme);
      renderUserDock();
      initPeerJS();
      renderServersRail();
      switchToHome();
      showToast(\`Signed in as \${state.user.display_name}\`);
      lucide.createIcons();
    }

    function applyTheme(t) {
      const theme = { ...THEME_PRESETS.crimson, ...(t || {}) };
      const root = document.documentElement.style;
      root.setProperty("--accent", theme.accent);
      root.setProperty("--accent-hover", theme.accentHover);
      root.setProperty("--accent-glow", hexToRgba(theme.accent, 0.28));
      root.setProperty("--bg-primary", theme.bgPrimary);
      root.setProperty("--bg-secondary", theme.bgSecondary);
      root.setProperty("--bg-tertiary", theme.bgTertiary);
      root.setProperty("--text-primary", theme.textPrimary);
    }

    function hexToRgba(hex, alpha) {
      const clean = (hex || "#dc2626").replace("#", "");
      const num = parseInt(clean, 16);
      const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
      return \`rgba(\${r}, \${g}, \${b}, \${alpha})\`;
    }

    function initPeerJS() {
      if (state.peer) return;
      const customId = \`daedelos-\${state.user.username}-\${Math.floor(Math.random() * 9000 + 1000)}\`;
      try {
        state.peer = new Peer(customId, { debug: 0 });
        state.peer.on("open", (id) => {
          state.myPeerId = id;
          state.store = loadStore();
          if (state.store.users[state.user.username]) {
            state.store.users[state.user.username].peer_id = id;
            saveStore(state.store);
          }
        });
        state.peer.on("call", async (call) => {
          if (!state.localStream) {
            state.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }).catch(() => new MediaStream());
            addVideoTile("local-me", \`\${state.user.display_name} (You)\`, state.localStream, true);
          }
          call.answer(state.localStream);
          bindRemoteCallEvents(call, call.peer);
        });
      } catch (err) {
        console.warn("PeerJS init skipped:", err);
      }
    }

    // =========================================================================
    // NAVIGATION: HOME, DMs, SERVERS & CHANNELS
    // =========================================================================
    function renderUserDock() {
      const u = state.user;
      document.getElementById("dock-displayname").textContent = u.display_name;
      document.getElementById("dock-username").textContent = \`@\${u.username}\`;
      const av = document.getElementById("dock-avatar");
      av.innerHTML = u.avatar_url
        ? \`<img src="\${escapeAttr(u.avatar_url)}" /><div class="status-dot"></div>\`
        : \`<span>\${escapeHtml((u.display_name || "U")[0].toUpperCase())}</span><div class="status-dot"></div>\`;
    }

    function getUserServers() {
      return state.store.servers.filter(s => s.id === "srv_daedelos_hq" || (s.members || []).includes(state.user.username));
    }

    function renderServersRail() {
      const list = document.getElementById("server-list");
      list.innerHTML = "";
      getUserServers().forEach((srv) => {
        const btn = document.createElement("button");
        btn.className = \`rail-item \${state.activeServer?.id === srv.id ? "active" : ""}\`;
        btn.title = srv.name;
        btn.innerHTML = srv.icon_url ? \`<img src="\${escapeAttr(srv.icon_url)}" />\` : escapeHtml(srv.name.slice(0, 2).toUpperCase());
        btn.onclick = () => switchToServer(srv.id);
        list.appendChild(btn);
      });
    }

    function switchToHome() {
      closeMobileDrawers();
      state.viewMode = "home";
      state.activeServer = null;
      document.getElementById("home-btn").classList.add("active");
      document.querySelectorAll("#server-list .rail-item").forEach(el => el.classList.remove("active"));
      document.getElementById("sidebar-title").textContent = "Daedelos Home";
      document.getElementById("invite-copy-btn").style.display = "none";

      renderHomeSidebar();
      openFriendsTab();
      renderMembersList();
    }

    function renderHomeSidebar() {
      state.store = loadStore();
      const me = state.store.users[state.user.username] || state.user;
      const incoming = me.incoming_requests || [];
      const friends = (me.friends || []).map(u => state.store.users[u]).filter(Boolean);

      const sb = document.getElementById("sidebar-content");
      sb.innerHTML = \`
        <div class="nav-item \${state.subView === "friends" ? "active" : ""}" onclick="openFriendsTab()">
          <i data-lucide="users" style="width:17px;"></i> Friends
          \${incoming.length ? \`<span style="margin-left:auto;background:var(--accent);color:#fff;font-size:11px;padding:1px 6px;border-radius:99px;">\${incoming.length}</span>\` : ""}
        </div>
        <div class="section-label">Direct Messages</div>
        <div id="dm-sidebar-list"></div>
      \`;

      const dmList = document.getElementById("dm-sidebar-list");
      friends.forEach((f) => {
        const active = state.subView === "chat" && state.activeDmUser?.username === f.username;
        const item = document.createElement("div");
        item.className = \`nav-item \${active ? "active" : ""}\`;
        item.innerHTML = \`
          <div class="avatar" style="width:28px;height:28px;font-size:12px;">
            \${f.avatar_url ? \`<img src="\${escapeAttr(f.avatar_url)}" />\` : escapeHtml((f.display_name || "U")[0].toUpperCase())}
            <div class="status-dot"></div>
          </div>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">\${escapeHtml(f.display_name)}</span>
        \`;
        item.onclick = () => openDmChat(f.username);
        dmList.appendChild(item);
      });
      lucide.createIcons();
    }

    function openFriendsTab() {
      closeMobileDrawers();
      state.subView = "friends";
      state.activeDmUser = null;
      document.getElementById("friends-view").style.display = "block";
      document.getElementById("chat-view").style.display = "none";
      document.getElementById("topbar-name").textContent = "Friends";
      document.getElementById("topbar-actions").innerHTML = "";
      renderHomeSidebar();
      renderFriendsView();
    }

    function getDmRoomId(u1, u2) {
      return "dm_" + [u1, u2].sort().join("_");
    }

    function openDmChat(friendUsername) {
      closeMobileDrawers();
      state.store = loadStore();
      const friend = state.store.users[friendUsername];
      if (!friend) return;

      state.subView = "chat";
      state.activeDmUser = friend;
      state.activeRoomId = getDmRoomId(state.user.username, friend.username);
      document.getElementById("friends-view").style.display = "none";
      document.getElementById("chat-view").style.display = "flex";
      document.getElementById("topbar-name").textContent = friend.display_name;

      document.getElementById("topbar-actions").innerHTML = \`
        <button class="btn-secondary" onclick="startDirectCall(false)" title="Voice Call">
          <i data-lucide="phone" style="width:15px;"></i> Call
        </button>
        <button class="btn-secondary" onclick="startDirectCall(true)" title="Video Call">
          <i data-lucide="video" style="width:15px;"></i> Video
        </button>
        <button class="btn-secondary" onclick="startScreenShareCall()" title="Share Screen">
          <i data-lucide="monitor-up" style="width:15px;"></i> Screen
        </button>
        <button class="btn-secondary" onclick="openProfileModal(state.store.users['\${escapeAttr(friend.username)}'])" title="View Profile">
          <i data-lucide="user" style="width:15px;"></i>
        </button>
      \`;
      lucide.createIcons();
      renderHomeSidebar();
      renderMessages(state.store.messages[state.activeRoomId] || []);
    }

    function switchToServer(serverId) {
      closeMobileDrawers();
      state.store = loadStore();
      const srv = state.store.servers.find(s => s.id === serverId);
      if (!srv) return;

      state.viewMode = "server";
      state.activeServer = srv;
      state.activeDmUser = null;
      document.getElementById("home-btn").classList.remove("active");
      renderServersRail();

      document.getElementById("sidebar-title").textContent = srv.name;
      document.getElementById("invite-copy-btn").style.display = "block";

      renderServerSidebar();
      renderMembersList();

      const firstText = (srv.channels || []).find(c => c.type === "text") || (srv.channels || [])[0];
      if (firstText) openChannel(firstText.id);
    }

    function renderServerSidebar() {
      const srv = state.activeServer;
      if (!srv) return;
      const sb = document.getElementById("sidebar-content");
      const textChannels = (srv.channels || []).filter(c => c.type === "text");
      const voiceChannels = (srv.channels || []).filter(c => c.type === "voice");

      sb.innerHTML = \`
        <div class="section-label">
          <span>Text Channels</span>
          <button onclick="openModal('channel-modal')"><i data-lucide="plus" style="width:14px;"></i></button>
        </div>
        <div id="text-channel-list"></div>
        <div class="section-label" style="margin-top:12px;">
          <span>Voice &amp; Screen</span>
          <button onclick="openModal('channel-modal')"><i data-lucide="plus" style="width:14px;"></i></button>
        </div>
        <div id="voice-channel-list"></div>
      \`;

      const tcEl = document.getElementById("text-channel-list");
      textChannels.forEach(c => {
        const div = document.createElement("div");
        div.className = \`nav-item \${state.activeChannel?.id === c.id ? "active" : ""}\`;
        div.innerHTML = \`<i data-lucide="hash" style="width:16px;"></i> <span>\${escapeHtml(c.name)}</span>\`;
        div.onclick = () => openChannel(c.id);
        tcEl.appendChild(div);
      });

      const vcEl = document.getElementById("voice-channel-list");
      voiceChannels.forEach(c => {
        const div = document.createElement("div");
        div.className = \`nav-item \${state.activeChannel?.id === c.id ? "active" : ""}\`;
        div.innerHTML = \`<i data-lucide="volume-2" style="width:16px;color:var(--accent-hover);"></i> <span>\${escapeHtml(c.name)}</span>\`;
        div.onclick = () => joinVoiceChannel(c.id);
        vcEl.appendChild(div);
      });
      lucide.createIcons();
    }

    function openChannel(channelId) {
      closeMobileDrawers();
      state.store = loadStore();
      const srv = state.store.servers.find(s => s.id === state.activeServer?.id);
      const ch = (srv?.channels || []).find(c => c.id === channelId);
      if (!ch) return;

      state.activeChannel = ch;
      state.subView = "chat";
      state.activeRoomId = ch.id;
      document.getElementById("friends-view").style.display = "none";
      document.getElementById("chat-view").style.display = "flex";
      document.getElementById("topbar-name").textContent = ch.name;
      document.getElementById("topbar-actions").innerHTML = "";
      renderServerSidebar();
      renderMessages(state.store.messages[ch.id] || []);
    }

    // =========================================================================
    // MESSAGES
    // =========================================================================
    function renderMessages(messages) {
      const list = document.getElementById("messages-list");
      list.innerHTML = "";
      (messages || []).forEach(appendMessage);
    }

    function appendMessage(m) {
      const list = document.getElementById("messages-list");
      const time = new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const row = document.createElement("div");
      row.className = "msg-row";
      row.innerHTML = \`
        <div class="avatar">
          \${m.avatar_url ? \`<img src="\${escapeAttr(m.avatar_url)}" />\` : escapeHtml((m.display_name || "U")[0].toUpperCase())}
        </div>
        <div class="msg-body">
          <div class="msg-header">
            <span class="msg-author" onclick="openProfileModal(state.store.users['\${escapeAttr(m.sender_username)}'])">\${escapeHtml(m.display_name || m.sender_username)}</span>
            <span class="msg-time">\${time}</span>
          </div>
          <div class="msg-text">\${escapeHtml(m.content)}</div>
        </div>
      \`;
      list.appendChild(row);
      list.scrollTop = list.scrollHeight;
    }

    function sendChatMessage(e) {
      e.preventDefault();
      const input = document.getElementById("chat-input");
      const content = input.value.trim();
      if (!content || !state.activeRoomId) return;

      state.store = loadStore();
      const me = state.store.users[state.user.username] || state.user;
      const msgObj = {
        id: "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        sender_username: me.username,
        display_name: me.display_name,
        avatar_url: me.avatar_url || "",
        content,
        created_at: Date.now()
      };

      if (!state.store.messages[state.activeRoomId]) {
        state.store.messages[state.activeRoomId] = [];
      }
      state.store.messages[state.activeRoomId].push(msgObj);
      saveStore(state.store);
      appendMessage(msgObj);
      input.value = "";
    }

    // =========================================================================
    // PEERJS CALLING: VOICE, VIDEO, SCREEN SHARE & VOICE CHANNELS
    // =========================================================================
    async function setupLocalMedia(withVideo = false) {
      document.getElementById("call-stage").style.display = "flex";
      if (state.localStream) state.localStream.getTracks().forEach(t => t.stop());
      state.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
      state.micEnabled = true;
      state.camEnabled = withVideo;
      updateCallControlButtons();
      addVideoTile("local-me", \`\${state.user.display_name} (You)\`, state.localStream, true);
    }

    async function startDirectCall(withVideo) {
      if (!state.activeDmUser) return;
      await setupLocalMedia(withVideo);
      const target = loadStore().users[state.activeDmUser.username];
      if (target?.peer_id) {
        dialPeer(target.peer_id, target.display_name);
        showToast(\`Calling \${target.display_name}...\`);
      } else {
        showToast("Call stage ready. Open this app on another device/tab to connect via Peer ID.");
      }
    }

    async function startScreenShareCall() {
      if (!state.activeDmUser) return;
      await setupLocalMedia(false);
      await toggleScreenShare();
      const target = loadStore().users[state.activeDmUser.username];
      if (target?.peer_id) {
        dialPeer(target.peer_id, target.display_name);
      }
    }

    async function joinVoiceChannel(channelId) {
      const srv = loadStore().servers.find(s => s.id === state.activeServer?.id);
      const ch = (srv?.channels || []).find(c => c.id === channelId);
      if (!ch) return;
      state.activeChannel = ch;
      document.getElementById("topbar-name").textContent = \`\${ch.name} (Voice & Screen)\`;
      renderServerSidebar();
      await setupLocalMedia(false);
    }

    function dialPeer(remotePeerId, label = "Peer") {
      if (!remotePeerId || !state.peer || !state.localStream) return;
      const streamToSend = state.screenStream || state.localStream;
      const call = state.peer.call(remotePeerId, streamToSend);
      if (call) bindRemoteCallEvents(call, label);
    }

    function bindRemoteCallEvents(call, label = "Remote User") {
      state.activeCalls.push(call);
      call.on("stream", (remoteStream) => {
        addVideoTile(\`remote-\${call.peer}\`, label, remoteStream, false);
      });
      call.on("close", () => {
        const tile = document.getElementById(\`tile-remote-\${call.peer}\`);
        if (tile) tile.remove();
      });
    }

    function addVideoTile(id, label, stream, muted = false) {
      const grid = document.getElementById("video-grid");
      let tile = document.getElementById(\`tile-\${id}\`);
      if (!tile) {
        tile = document.createElement("div");
        tile.className = "video-tile";
        tile.id = \`tile-\${id}\`;
        tile.innerHTML = \`<video autoplay playsinline \${muted ? "muted" : ""}></video><div class="video-label">\${escapeHtml(label)}</div>\`;
        grid.appendChild(tile);
      }
      tile.querySelector("video").srcObject = stream;
    }

    function toggleMic() {
      if (!state.localStream) return;
      state.micEnabled = !state.micEnabled;
      state.localStream.getAudioTracks().forEach(t => (t.enabled = state.micEnabled));
      updateCallControlButtons();
    }

    async function toggleCamera() {
      if (!state.localStream) return;
      state.camEnabled = !state.camEnabled;
      const videoTracks = state.localStream.getVideoTracks();
      if (videoTracks.length > 0) {
        videoTracks.forEach(t => (t.enabled = state.camEnabled));
      } else if (state.camEnabled) {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const track = camStream.getVideoTracks()[0];
        state.localStream.addTrack(track);
        replaceOutgoingVideoTrack(track);
      }
      updateCallControlButtons();
    }

    async function toggleScreenShare() {
      if (!state.screenEnabled) {
        try {
          state.screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
          const screenTrack = state.screenStream.getVideoTracks()[0];
          state.screenEnabled = true;
          addVideoTile("local-screen", "Your Screen Share", state.screenStream, true);
          replaceOutgoingVideoTrack(screenTrack);
          screenTrack.onended = () => {
            state.screenEnabled = false;
            document.getElementById("tile-local-screen")?.remove();
            updateCallControlButtons();
          };
        } catch (err) {
          console.warn("Screen share cancelled", err);
        }
      } else {
        state.screenStream?.getTracks().forEach(t => t.stop());
        state.screenStream = null;
        state.screenEnabled = false;
        document.getElementById("tile-local-screen")?.remove();
      }
      updateCallControlButtons();
    }

    function replaceOutgoingVideoTrack(newTrack) {
      state.activeCalls.forEach(call => {
        if (!call.peerConnection) return;
        const sender = call.peerConnection.getSenders().find(s => s.track && s.track.kind === "video");
        if (sender) sender.replaceTrack(newTrack);
      });
    }

    function updateCallControlButtons() {
      document.getElementById("btn-mic").classList.toggle("active", state.micEnabled);
      document.getElementById("btn-cam").classList.toggle("active", state.camEnabled);
      document.getElementById("btn-screen").classList.toggle("active", state.screenEnabled);
    }

    function endActiveCall() {
      state.activeCalls.forEach(c => c.close());
      state.activeCalls = [];
      state.localStream?.getTracks().forEach(t => t.stop());
      state.screenStream?.getTracks().forEach(t => t.stop());
      state.localStream = null;
      state.screenStream = null;
      state.screenEnabled = false;
      state.camEnabled = false;
      document.getElementById("video-grid").innerHTML = "";
      document.getElementById("call-stage").style.display = "none";
    }

    // =========================================================================
    // FRIENDS & SERVERS
    // =========================================================================
    function renderFriendsView() {
      state.store = loadStore();
      const me = state.store.users[state.user.username] || state.user;
      const incoming = me.incoming_requests || [];
      const friends = (me.friends || []).map(u => state.store.users[u]).filter(Boolean);

      const reqSec = document.getElementById("incoming-requests-section");
      if (incoming.length > 0) {
        reqSec.innerHTML = \`<h4 class="section-label" style="padding-left:0;margin-bottom:8px;">Pending Friend Requests (\${incoming.length})</h4>\` +
          incoming.map(fromUser => {
            const sender = state.store.users[fromUser] || { username: fromUser, display_name: fromUser };
            return \`
              <div class="friend-card">
                <div><strong>\${escapeHtml(sender.display_name)}</strong> <span style="color:var(--text-muted);font-size:12px;">@\${escapeHtml(sender.username)}</span></div>
                <div style="display:flex;gap:8px;">
                  <button class="btn-primary" style="width:auto;padding:6px 12px;" onclick="respondFriend('\${escapeAttr(sender.username)}', true)">Accept</button>
                  <button class="btn-secondary" onclick="respondFriend('\${escapeAttr(sender.username)}', false)">Decline</button>
                </div>
              </div>
            \`;
          }).join("");
      } else {
        reqSec.innerHTML = "";
      }

      const container = document.getElementById("friends-list-container");
      if (friends.length === 0) {
        container.innerHTML = \`<p style="color:var(--text-muted);font-size:13px;">No friends yet. Add any registered username above.</p>\`;
        return;
      }

      container.innerHTML = friends.map(f => \`
        <div class="friend-card">
          <div style="display:flex;align-items:center;gap:12px;cursor:pointer;" onclick="openProfileModal(state.store.users['\${escapeAttr(f.username)}'])">
            <div class="avatar">
              \${f.avatar_url ? \`<img src="\${escapeAttr(f.avatar_url)}" />\` : escapeHtml((f.display_name || "U")[0].toUpperCase())}
              <div class="status-dot"></div>
            </div>
            <div>
              <div style="font-weight:700;font-size:14px;">\${escapeHtml(f.display_name)}</div>
              <div style="font-size:12px;color:var(--text-muted);">@\${escapeHtml(f.username)} • \${escapeHtml(f.status_note || "Online")}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-secondary" onclick="openDmChat('\${escapeAttr(f.username)}')"><i data-lucide="message-square" style="width:14px;"></i> DM</button>
            <button class="btn-secondary" onclick="openProfileModal(state.store.users['\${escapeAttr(f.username)}'])"><i data-lucide="user" style="width:14px;"></i> Profile</button>
          </div>
        </div>
      \`).join("");
      lucide.createIcons();
    }

    function sendFriendRequest(e) {
      e.preventDefault();
      const input = document.getElementById("add-friend-input");
      const targetUsername = input.value.trim().toLowerCase().replace(/^@/, "");
      if (!targetUsername) return;

      state.store = loadStore();
      const target = state.store.users[targetUsername];
      const me = state.store.users[state.user.username];
      if (!target) {
        showToast("No account found with that username.");
        return;
      }
      if (target.username === me.username) {
        showToast("You cannot add your own account.");
        return;
      }
      me.friends = me.friends || [];
      target.friends = target.friends || [];
      target.incoming_requests = target.incoming_requests || [];

      if (me.friends.includes(target.username)) {
        showToast("Already friends.");
        return;
      }
      if (!target.incoming_requests.includes(me.username)) {
        target.incoming_requests.push(me.username);
      }
      saveStore(state.store);
      input.value = "";
      renderFriendsView();
      showToast(\`Friend request sent to @\${target.username}\`);
    }

    function respondFriend(fromUsername, accept) {
      state.store = loadStore();
      const me = state.store.users[state.user.username];
      const sender = state.store.users[fromUsername];
      me.incoming_requests = (me.incoming_requests || []).filter(u => u !== fromUsername);
      if (accept) {
        me.friends = me.friends || [];
        sender.friends = sender.friends || [];
        if (!me.friends.includes(fromUsername)) me.friends.push(fromUsername);
        if (!sender.friends.includes(me.username)) sender.friends.push(me.username);
      }
      saveStore(state.store);
      renderFriendsView();
      renderHomeSidebar();
      renderMembersList();
    }

    function renderMembersList() {
      state.store = loadStore();
      const list = document.getElementById("members-list");
      const allUsers = Object.values(state.store.users || {}).filter(Boolean);
      const people = state.viewMode === "server"
        ? allUsers.filter(u => state.activeServer?.id === "srv_daedelos_hq" || (state.activeServer?.members || []).includes(u.username))
        : allUsers;

      list.innerHTML = people.map(p => \`
        <div class="nav-item" onclick="openProfileModal(state.store.users['\${escapeAttr(p.username)}'])">
          <div class="avatar" style="width:30px;height:30px;font-size:12px;">
            \${p.avatar_url ? \`<img src="\${escapeAttr(p.avatar_url)}" />\` : escapeHtml((p.display_name || "U")[0].toUpperCase())}
            <div class="status-dot"></div>
          </div>
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">\${escapeHtml(p.display_name)}</div>
            <div style="font-size:11px;color:var(--text-muted);">@\${escapeHtml(p.username)}</div>
          </div>
        </div>
      \`).join("");
    }

    function createServer() {
      const name = document.getElementById("new-server-name").value.trim();
      const icon_url = document.getElementById("new-server-icon").value.trim();
      if (!name) return;

      state.store = loadStore();
      const code = "DDL-" + Math.random().toString(36).slice(2, 8).toUpperCase();
      const srv = {
        id: "srv_" + Date.now(),
        name,
        icon_url,
        banner_color: "#dc2626",
        invite_code: code,
        owner_username: state.user.username,
        members: [state.user.username],
        channels: [
          { id: "chn_" + Date.now() + "_1", name: "general", type: "text" },
          { id: "chn_" + Date.now() + "_2", name: "Voice & Screen", type: "voice" }
        ]
      };
      state.store.servers.push(srv);
      saveStore(state.store);
      closeModal("server-modal");
      document.getElementById("new-server-name").value = "";
      document.getElementById("new-server-icon").value = "";
      switchToServer(srv.id);
      showToast(\`Created \${srv.name} (Code: \${code})\`);
    }

    function joinServer() {
      const inviteCode = document.getElementById("join-server-code").value.trim().toUpperCase();
      if (!inviteCode) return;

      state.store = loadStore();
      const srv = state.store.servers.find(s => s.invite_code.toUpperCase() === inviteCode);
      if (!srv) {
        showToast("Invite code not found.");
        return;
      }
      srv.members = srv.members || [];
      if (!srv.members.includes(state.user.username)) srv.members.push(state.user.username);
      saveStore(state.store);
      closeModal("server-modal");
      document.getElementById("join-server-code").value = "";
      switchToServer(srv.id);
    }

    function createChannel() {
      if (!state.activeServer) return;
      const name = document.getElementById("new-channel-name").value.trim().toLowerCase().replace(/[^a-z0-9-_ ]/g, "");
      const type = document.getElementById("new-channel-type").value;
      if (!name) return;

      state.store = loadStore();
      const srv = state.store.servers.find(s => s.id === state.activeServer.id);
      if (!srv) return;
      const ch = { id: "chn_" + Date.now(), name, type };
      srv.channels.push(ch);
      saveStore(state.store);
      closeModal("channel-modal");
      document.getElementById("new-channel-name").value = "";
      switchToServer(srv.id);
      if (type === "text") openChannel(ch.id);
    }

    function copyInviteCode() {
      if (!state.activeServer) return;
      navigator.clipboard?.writeText(state.activeServer.invite_code);
      showToast(\`Invite code: \${state.activeServer.invite_code}\`);
    }

    // =========================================================================
    // PROFILE VIEWER, EXTRA FIELDS, SETTINGS & ACCOUNT EXPORT/IMPORT
    // =========================================================================
    function renderCustomFieldEditorRows(fields = []) {
      const list = document.getElementById("set-custom-fields-list");
      list.innerHTML = "";
      (fields || []).forEach((f) => {
        addCustomFieldRow(f.label || "", f.value || "");
      });
    }

    function addCustomFieldRow(label = "", value = "") {
      const list = document.getElementById("set-custom-fields-list");
      const row = document.createElement("div");
      row.className = "custom-field-row";
      row.innerHTML = \`
        <input class="input-box cf-label" placeholder="Field name (e.g. Gear)" value="\${escapeAttr(label)}" style="flex:1;min-width:120px;" />
        <input class="input-box cf-value" placeholder="Value (e.g. Waveform Free)" value="\${escapeAttr(value)}" style="flex:1.4;min-width:140px;" />
        <button type="button" class="btn-secondary" style="padding:9px;" title="Remove field" onclick="this.parentElement.remove()">
          <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
        </button>
      \`;
      list.appendChild(row);
      lucide.createIcons();
    }

    function readCustomFieldRows() {
      const rows = Array.from(document.querySelectorAll("#set-custom-fields-list .custom-field-row"));
      return rows
        .map(r => ({
          label: r.querySelector(".cf-label")?.value.trim() || "",
          value: r.querySelector(".cf-value")?.value.trim() || ""
        }))
        .filter(f => f.label || f.value);
    }

    function openProfileModal(u) {
      if (!u) return;
      const banner = document.getElementById("view-profile-banner");
      banner.style.backgroundColor = u.banner_color || "#8b0000";
      banner.style.backgroundImage = u.banner_url ? \`url("\${escapeAttr(u.banner_url)}")\` : "none";

      const av = document.getElementById("view-profile-avatar");
      av.innerHTML = u.avatar_url ? \`<img src="\${escapeAttr(u.avatar_url)}" />\` : escapeHtml((u.display_name || "U")[0].toUpperCase());

      document.getElementById("view-profile-displayname").textContent = u.display_name;
      document.getElementById("view-profile-username").textContent = \`@\${u.username}\`;
      document.getElementById("view-profile-pronouns").textContent = u.pronouns || "";

      const metaCards = [];
      if (u.role) metaCards.push(\`<div class="meta-box"><div class="meta-label">Role</div><div class="meta-value">\${escapeHtml(u.role)}</div></div>\`);
      if (u.location) metaCards.push(\`<div class="meta-box"><div class="meta-label">Location</div><div class="meta-value">\${escapeHtml(u.location)}</div></div>\`);
      if (u.birthday) metaCards.push(\`<div class="meta-box"><div class="meta-label">Birthday / Note</div><div class="meta-value">\${escapeHtml(u.birthday)}</div></div>\`);
      if (u.status_note) metaCards.push(\`<div class="meta-box"><div class="meta-label">Status</div><div class="meta-value">\${escapeHtml(u.status_note)}</div></div>\`);
      if (u.website) {
        const safeHref = /^https?:\\/\\//i.test(u.website) ? escapeAttr(u.website) : "#";
        metaCards.push(\`<div class="meta-box" style="grid-column:1 / -1;"><div class="meta-label">Website</div><div class="meta-value"><a href="\${safeHref}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-hover);text-decoration:underline;">\${escapeHtml(u.website)}</a></div></div>\`);
      }
      document.getElementById("view-profile-meta-grid").innerHTML = metaCards.join("");

      document.getElementById("view-profile-bio").textContent = u.bio || "No bio set yet.";

      const customList = (u.custom_fields || []).filter(f => f.label || f.value);
      document.getElementById("view-profile-custom-fields").innerHTML = customList.length
        ? \`<div class="section-label" style="padding-left:0;">Extra Account Fields</div>\` +
          \`<div class="meta-grid">\` +
          customList.map(f => \`<div class="meta-box"><div class="meta-label">\${escapeHtml(f.label || "Field")}</div><div class="meta-value">\${escapeHtml(f.value)}</div></div>\`).join("") +
          \`</div>\`
        : "";

      const actions = document.getElementById("view-profile-actions");
      if (u.username === state.user.username) {
        actions.innerHTML = \`<button class="btn-primary" onclick="closeModal('profile-modal');openSettingsModal()">Edit Account &amp; Theme</button>\`;
      } else {
        actions.innerHTML = \`<button class="btn-primary" onclick="closeModal('profile-modal');openDmChat('\${escapeAttr(u.username)}')">Send Direct Message</button>\`;
      }
      openModal("profile-modal");
      lucide.createIcons();
    }

    function openSettingsModal() {
      state.store = loadStore();
      const u = state.store.users[state.user.username] || state.user;
      document.getElementById("set-displayname").value = u.display_name || "";
      document.getElementById("set-pronouns").value = u.pronouns || "";
      document.getElementById("set-role").value = u.role || "";
      document.getElementById("set-location").value = u.location || "";
      document.getElementById("set-website").value = u.website || "";
      document.getElementById("set-birthday").value = u.birthday || "";
      document.getElementById("set-status-note").value = u.status_note || "";
      renderCustomFieldEditorRows(u.custom_fields || []);
      document.getElementById("set-avatar-url").value = u.avatar_url || "";
      document.getElementById("set-banner-url").value = u.banner_url || "";
      document.getElementById("set-banner-color").value = u.banner_color || "#8b0000";
      document.getElementById("set-bio").value = u.bio || "";

      const t = { ...THEME_PRESETS.crimson, ...(u.theme || {}) };
      document.getElementById("thm-accent").value = t.accent;
      document.getElementById("thm-accentHover").value = t.accentHover;
      document.getElementById("thm-bgPrimary").value = t.bgPrimary;
      document.getElementById("thm-bgSecondary").value = t.bgSecondary;
      document.getElementById("thm-bgTertiary").value = t.bgTertiary;
      document.getElementById("thm-textPrimary").value = t.textPrimary;

      openModal("settings-modal");
      lucide.createIcons();
    }

    function applyThemePreset(key) {
      const t = THEME_PRESETS[key];
      if (!t) return;
      document.getElementById("thm-accent").value = t.accent;
      document.getElementById("thm-accentHover").value = t.accentHover;
      document.getElementById("thm-bgPrimary").value = t.bgPrimary;
      document.getElementById("thm-bgSecondary").value = t.bgSecondary;
      document.getElementById("thm-bgTertiary").value = t.bgTertiary;
      document.getElementById("thm-textPrimary").value = t.textPrimary;
      applyTheme(t);
    }

    function previewThemeFromInputs() {
      applyTheme(readThemeInputs());
    }

    function readThemeInputs() {
      return {
        accent: document.getElementById("thm-accent").value,
        accentHover: document.getElementById("thm-accentHover").value,
        bgPrimary: document.getElementById("thm-bgPrimary").value,
        bgSecondary: document.getElementById("thm-bgSecondary").value,
        bgTertiary: document.getElementById("thm-bgTertiary").value,
        textPrimary: document.getElementById("thm-textPrimary").value
      };
    }

    function saveProfileAndSettings() {
      state.store = loadStore();
      const me = state.store.users[state.user.username];
      if (!me) return;

      me.display_name = document.getElementById("set-displayname").value.trim() || me.username;
      me.pronouns = document.getElementById("set-pronouns").value.trim();
      me.role = document.getElementById("set-role").value.trim();
      me.location = document.getElementById("set-location").value.trim();
      me.website = document.getElementById("set-website").value.trim();
      me.birthday = document.getElementById("set-birthday").value.trim();
      me.status_note = document.getElementById("set-status-note").value.trim();
      me.custom_fields = readCustomFieldRows();
      me.avatar_url = document.getElementById("set-avatar-url").value.trim();
      me.banner_url = document.getElementById("set-banner-url").value.trim();
      me.banner_color = document.getElementById("set-banner-color").value;
      me.bio = document.getElementById("set-bio").value.trim();
      me.theme = readThemeInputs();

      saveStore(state.store);
      state.user = me;
      applyTheme(me.theme);
      renderUserDock();
      renderMembersList();
      renderFriendsView();
      closeModal("settings-modal");
      showToast("Saved account profile, extra fields & theme.");
    }

    function exportAccountBackup() {
      state.store = loadStore();
      const accountRecord = state.store.users[state.user.username];
      const blob = new Blob([JSON.stringify({ account: accountRecord }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = \`daedelos-account-\${state.user.username}.json\`;
      a.click();
      URL.revokeObjectURL(url);
    }

    function importAccountBackup(input) {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          const acc = parsed.account || parsed;
          if (!acc.username) return;
          state.store = loadStore();
          state.store.users[acc.username] = { ...state.store.users[acc.username], ...acc };
          saveStore(state.store);
          if (acc.username === state.user.username) {
            state.user = state.store.users[acc.username];
            applyTheme(state.user.theme);
            renderUserDock();
          }
          renderMembersList();
          showToast(\`Imported account @\${acc.username}\`);
        } catch {
          showToast("Invalid account JSON file.");
        }
      };
      reader.readAsText(file);
    }

    function encodeImageFile(input, targetInputId) {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById(targetInputId).value = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    }

    function logout() {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
      location.reload();
    }

    function showToast(text) {
      const el = document.getElementById("toast-msg");
      el.textContent = text;
      el.style.display = "flex";
      clearTimeout(el._timer);
      el._timer = setTimeout(() => { el.style.display = "none"; }, 2800);
    }

    function openModal(id) { document.getElementById(id).style.display = "flex"; }
    function closeModal(id) { document.getElementById(id).style.display = "none"; }
    function escapeHtml(str) {
      return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
    }
    function escapeAttr(str) {
      return String(str || "").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
  </script>
</body>
</html>
`;

export default {
  async fetch(request, env, ctx) {
    if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
      const assetResp = await env.ASSETS.fetch(request);
      if (assetResp && assetResp.status !== 404) {
        return assetResp;
      }
    }

    return new Response(HTML, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "no-cache"
      }
    });
  }
};
