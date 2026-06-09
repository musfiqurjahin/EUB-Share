(function () {
    'use strict';

    const firebaseConfig = {
        apiKey: "AIzaSyD04RbGEgVCfzA7orjkW8ZUsCtwji968c8",
        authDomain: "eub-cse.firebaseapp.com",
        projectId: "eub-cse",
        storageBucket: "eub-cse.firebasestorage.app",
        messagingSenderId: "545951625862",
        appId: "1:545951625862:web:61e456d880064628139707"
    };
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();

    /* ── UTILS ── */
    const $ = id => document.getElementById(id);
    function esc(s) { return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
    function uid5() { return String(Math.floor(10000 + Math.random() * 90000)); }
    function timeAgo(ts) {
        if (!ts) return '';
        const s = Math.floor((Date.now() - ts.toMillis()) / 1000);
        if (s < 60) return 'just now';
        if (s < 3600) return `${Math.floor(s / 60)}m ago`;
        if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
        return `${Math.floor(s / 86400)}d ago`;
    }
    function publicUrl(code) { return `${location.origin}${location.pathname}?u=${code}`; }
    function pwScore(p) {
        let n = 0;
        if (p.length >= 6) n++;
        if (/[A-Z]/.test(p)) n++;
        if (/[0-9]/.test(p)) n++;
        if (/[^A-Za-z0-9]/.test(p)) n++;
        return n;
    }
    function isValid5Digit(v) { return /^\d{5}$/.test(v); }

    /* ── TOAST ── */
    let tTimer;
    function toast(msg, type = 'info') {
        const el = $('toast');
        const icons = { info: 'fa-circle-info', success: 'fa-circle-check', error: 'fa-circle-xmark', warn: 'fa-triangle-exclamation' };
        const colors = { info: 'var(--accent2)', success: 'var(--accent)', error: 'var(--danger)', warn: 'var(--warn)' };
        el.innerHTML = `<i class="fa-solid ${icons[type]}" style="color:${colors[type]};"></i> ${esc(msg)}`;
        el.classList.add('show');
        clearTimeout(tTimer);
        tTimer = setTimeout(() => el.classList.remove('show'), 3200);
    }
    async function copyText(t) {
        try { await navigator.clipboard.writeText(t); toast('Copied to clipboard!', 'success'); }
        catch { prompt('Copy this:', t); }
    }

    /* ── MODAL ── */
    function modal(html, onReady, extraClass = '') {
        const bg = document.createElement('div');
        bg.className = 'modal-bg';
        bg.innerHTML = `<div class="modal ${extraClass}">${html}</div>`;
        bg.addEventListener('click', e => { if (e.target === bg) bg.remove(); });
        document.body.appendChild(bg);
        onReady && onReady(bg);
        return bg;
    }

    /* ── CLEAR FORM ── */
    function clearAuthForms() {
        ['lEmail', 'lPass', 'sName', 'sEmail', 'sPass', 'sPass2', 'fEmail'].forEach(id => {
            const el = $(id); if (el) el.value = '';
        });
        ['as0', 'as1', 'as2', 'as3'].forEach(id => { const el = $(id); if (el) el.style.background = ''; });
        $('authAlert').innerHTML = '';
    }

    /* ── STATE ── */
    let user = null, profile = {}, shareCode = null, shareActive = false, posts = [];
    let unsubPosts = null, unsubProfile = null, unsubPublicPosts = null, unsubPublicProfile = null;
    let editingPostId = null;
    let userPrefs = { defaultLang: 'py', tabSize: 2 };

    /* ── ROUTE ── */
    const params = new URLSearchParams(location.search);
    const publicCode = params.get('u');

    function showScreen(id) {
        ['auth-screen', 'app', 'public-view', 'not-found'].forEach(s => {
            const el = $(s);
            el.classList.remove('visible');
            if (s === 'app') el.style.display = 'none';
        });
        const target = $(id);
        if (id === 'app') { target.style.display = 'flex'; }
        else { target.classList.add('visible'); }
    }

    /* ── AUTH STATE ── */
    auth.onAuthStateChanged(async u => {
        if (publicCode) { await loadPublicView(publicCode); return; }
        user = u;
        if (!u) {
            if (unsubPosts) { unsubPosts(); unsubPosts = null; }
            if (unsubProfile) { unsubProfile(); unsubProfile = null; }
            clearAuthForms();
            // Reset login button
            const btn = $('loginBtn');
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In'; }
            bootAuth();
            return;
        }
        await loadProfile();
        await loadShareInfo();
        bootApp();
    });

    /* ── AUTH SCREEN ── */
    function bootAuth() {
        showScreen('auth-screen');
        let mode = 'login';
        const panes = { login: $('paneLogin'), signup: $('paneSignup'), forgot: $('paneForgot') };
        const tabs = document.querySelectorAll('.auth-tab');
        const alertEl = $('authAlert');
        function setMode(m) {
            mode = m;
            Object.values(panes).forEach(p => p.style.display = 'none');
            panes[m].style.display = 'block';
            tabs.forEach(t => t.classList.toggle('active', t.dataset.mode === m));
            alertEl.innerHTML = '';
        }
        tabs.forEach(t => t.addEventListener('click', () => setMode(t.dataset.mode)));
        function showErr(msg) { alertEl.innerHTML = `<div class="alert alert-err"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(msg)}</div>`; }
        function showOk(msg) { alertEl.innerHTML = `<div class="alert alert-ok"><i class="fa-solid fa-circle-check"></i> ${esc(msg)}</div>`; }

        function makeToggle(btnId, inpId) {
            const btn = $(btnId); if (!btn) return;
            btn.addEventListener('click', () => {
                const inp = $(inpId), shown = inp.type === 'text';
                inp.type = shown ? 'password' : 'text';
                btn.innerHTML = shown ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
            });
        }
        makeToggle('toggleLPass', 'lPass');
        makeToggle('toggleSPass', 'sPass');
        makeToggle('toggleSPass2', 'sPass2');

        $('sPass').addEventListener('input', function () {
            const sc = pwScore(this.value), colors = ['#ff4466', '#ffb347', '#3b82f6', '#00e5a0'];
            for (let i = 0; i < 4; i++) $('as' + i).style.background = i < sc ? colors[sc - 1] : '';
        });

        $('loginBtn').addEventListener('click', async () => {
            const email = $('lEmail').value.trim(), pass = $('lPass').value;
            if (!email || !pass) { showErr('Fill all fields.'); return; }
            $('loginBtn').disabled = true;
            $('loginBtn').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in…';
            try { await auth.signInWithEmailAndPassword(email, pass); }
            catch (e) {
                showErr(e.message.replace('Firebase: ', ''));
                $('loginBtn').disabled = false;
                $('loginBtn').innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Sign In';
            }
        });

        $('signupBtn').addEventListener('click', async () => {
            const name = $('sName').value.trim(), email = $('sEmail').value.trim(), pass = $('sPass').value, pass2 = $('sPass2').value;
            if (!name || !email || !pass) { showErr('Fill all fields.'); return; }
            if (pass !== pass2) { showErr('Passwords do not match.'); return; }
            if (pass.length < 6) { showErr('Password must be at least 6 characters.'); return; }
            $('signupBtn').disabled = true;
            $('signupBtn').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating…';
            try {
                const cred = await auth.createUserWithEmailAndPassword(email, pass);
                const code = uid5();
                await db.collection('users').doc(cred.user.uid).set({
                    displayName: name, shareCode: code, shareActive: true,
                    handle: '', bio: '',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (e) {
                showErr(e.message.replace('Firebase: ', ''));
                $('signupBtn').disabled = false;
                $('signupBtn').innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
            }
        });

        $('resetBtn').addEventListener('click', async () => {
            const email = $('fEmail').value.trim();
            if (!email) { showErr('Enter your email.'); return; }
            try { await auth.sendPasswordResetEmail(email); showOk('Reset email sent! Check your inbox.'); }
            catch (e) { showErr(e.message.replace('Firebase: ', '')); }
        });
    }

    /* ── PROFILE ── */
    async function loadProfile() {
        const doc = await db.collection('users').doc(user.uid).get();
        if (doc.exists) {
            profile = doc.data();
        } else {
            profile = { displayName: user.email.split('@')[0], shareCode: uid5(), shareActive: true, handle: '', bio: '' };
            await db.collection('users').doc(user.uid).set({ ...profile, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        }
    }
    async function loadShareInfo() {
        shareCode = profile.shareCode || null;
        shareActive = profile.shareActive !== false;
    }

    /* ── BOOT APP ── */
    function bootApp() {
        showScreen('app');
        const disp = profile.displayName || 'User';
        $('navAvatar').textContent = disp.charAt(0).toUpperCase();
        $('navName').textContent = disp;
        $('navEmail').textContent = user.email;
        $('setName').value = disp;
        $('setHandle').value = profile.handle || '';
        $('setBio').value = profile.bio || '';
        $('setEmail').textContent = user.email;
        $('setVerified').innerHTML = user.emailVerified
            ? '<span style="color:var(--accent)"><i class="fa-solid fa-circle-check"></i> Verified</span>'
            : '<span style="color:var(--danger)"><i class="fa-solid fa-circle-xmark"></i> Not verified</span>';
        if (profile.createdAt) {
            const d = profile.createdAt.toDate();
            $('setCreated').textContent = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        }
        // Session info
        $('sessionBrowser').textContent = navigator.userAgent.substring(0, 60) + '…';

        // Panel nav
        document.querySelectorAll('.nav-item[data-panel]').forEach(item => {
            item.addEventListener('click', () => {
                document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
                item.classList.add('active');
                const id = item.dataset.panel;
                document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
                $('panel' + id.charAt(0).toUpperCase() + id.slice(1)).classList.add('active');
                $('topbarTitle').textContent = item.querySelector('i').nextSibling.textContent.trim();
                if (id === 'share') renderSharePanel();
                if (id === 'posts') renderPosts();
                if (id === 'settings') refreshSettingsStats();
                closeSidebar();
            });
        });

        $('hamburgerBtn').addEventListener('click', () => {
            $('sidebar').classList.toggle('open');
            $('sidebarOverlay').classList.toggle('show');
        });
        $('sidebarOverlay').addEventListener('click', closeSidebar);
        function closeSidebar() { $('sidebar').classList.remove('open'); $('sidebarOverlay').classList.remove('show'); }

        $('viewPublicBtn').addEventListener('click', () => {
            if (!shareCode || !shareActive) { toast('Your share link is inactive.', 'warn'); return; }
            window.open(publicUrl(shareCode), '_blank');
        });

        $('signOutBtn').addEventListener('click', () => {
            modal(`
            <div class="modal-title">Sign out?</div>
            <div class="modal-sub">You'll need to sign in again to access your account.</div>
            <div class="modal-actions">
                <button class="btn btn-ghost" id="mc">Cancel</button>
                <button class="btn btn-danger" id="mo">Sign Out</button>
            </div>
        `, bg => {
                bg.querySelector('#mc').onclick = () => bg.remove();
                bg.querySelector('#mo').onclick = () => { auth.signOut(); bg.remove(); };
            });
        });

        bootCompose();
        bootSettings();
        startLivePostsListener();
        startLiveProfileListener();
        renderSharePanel();
    }

    function refreshSettingsStats() {
        $('setPostCount').textContent = posts.length;
    }

    /* ── LIVE PROFILE LISTENER ── */
    function startLiveProfileListener() {
        if (unsubProfile) unsubProfile();
        unsubProfile = db.collection('users').doc(user.uid).onSnapshot(doc => {
            if (!doc.exists) return;
            const data = doc.data();
            shareCode = data.shareCode || null;
            shareActive = data.shareActive !== false;
            profile.shareCode = shareCode;
            profile.shareActive = shareActive;
            profile.displayName = data.displayName || profile.displayName;
            profile.handle = data.handle || '';
            profile.bio = data.bio || '';
            if ($('panelShare').classList.contains('active')) renderSharePanel();
        }, err => console.error('Profile listener error:', err));
    }

    /* ── LIVE POSTS LISTENER ── */
    function startLivePostsListener() {
        if (unsubPosts) unsubPosts();
        unsubPosts = db.collection('posts')
            .where('uid', '==', user.uid)
            .onSnapshot(snap => {
                posts = snap.docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .sort((a, b) => {
                        const ta = a.createdAt ? a.createdAt.toMillis() : 0;
                        const tb = b.createdAt ? b.createdAt.toMillis() : 0;
                        return tb - ta;
                    })
                    .slice(0, 50);
                updatePostBadge();
                if ($('panelPosts').classList.contains('active')) renderPosts();
                $('setPostCount').textContent = posts.length;
            }, err => {
                console.error('Posts listener error:', err);
                toast('Could not load posts: ' + err.message, 'error');
            });
    }

    /* ── COMPOSE ── */
    function bootCompose() {
        const ta = $('postCode');
        const lnEl = $('lineNums');
        function updateMeta() {
            const lines = ta.value.split('\n');
            $('charCount').textContent = ta.value.length;
            $('lineCount').textContent = lines.length;
            lnEl.innerHTML = lines.map((_, i) => i + 1).join('<br>');
        }
        ta.addEventListener('input', updateMeta);
        ta.addEventListener('keydown', e => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const s = ta.selectionStart, end = ta.selectionEnd;
                ta.value = ta.value.substring(0, s) + '  ' + ta.value.substring(end);
                ta.selectionStart = ta.selectionEnd = s + 2;
                updateMeta();
            }
        });
        updateMeta();

        $('clearComposeBtn').addEventListener('click', () => {
            ta.value = ''; $('postTitle').value = ''; $('postFeedback').innerHTML = ''; updateMeta();
            cancelEditMode();
        });

        $('cancelEditBtn').addEventListener('click', cancelEditMode);

        $('postBtn').addEventListener('click', async () => {
            const title = $('postTitle').value.trim();
            const code = ta.value.trim();
            const lang = $('postLang').value;
            if (!title) { toast('Add a title for your snippet.', 'warn'); $('postTitle').focus(); return; }
            if (!code) { toast('The code editor is empty.', 'warn'); ta.focus(); return; }
            $('postBtn').disabled = true;

            if (editingPostId) {
                // EDIT MODE
                $('postBtn').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving…';
                try {
                    await db.collection('posts').doc(editingPostId).update({ title, code, lang, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
                    toast('Post updated!', 'success');
                    $('postFeedback').innerHTML = `<div class="alert alert-ok"><i class="fa-solid fa-circle-check"></i> Post updated successfully.</div>`;
                    ta.value = ''; $('postTitle').value = ''; updateMeta();
                    cancelEditMode();
                } catch (e) { toast(e.message, 'error'); }
            } else {
                // NEW POST
                $('postBtn').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Posting…';
                try {
                    await db.collection('posts').add({ uid: user.uid, title, code, lang, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
                    $('postFeedback').innerHTML = `<div class="alert alert-ok"><i class="fa-solid fa-circle-check"></i> Posted! Visible on your <a href="${publicUrl(shareCode)}" target="_blank" style="color:var(--accent)">public page</a>.</div>`;
                    ta.value = ''; $('postTitle').value = ''; updateMeta();
                    toast('Snippet posted!', 'success');
                } catch (e) { toast(e.message, 'error'); }
            }
            $('postBtn').disabled = false;
            $('postBtn').innerHTML = '<i class="fa-solid fa-paper-plane"></i> Post Snippet';
        });
    }

    function enterEditMode(post) {
        editingPostId = post.id;
        $('postTitle').value = post.title;
        $('postCode').value = post.code;
        $('postLang').value = post.lang || 'plain';
        $('editPostTitle').textContent = `"${post.title}"`;
        $('editModeBanner').style.display = 'flex';
        $('postBtn').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Changes';
        // Switch to compose panel
        document.querySelectorAll('.nav-item[data-panel]').forEach(x => x.classList.remove('active'));
        document.querySelector('.nav-item[data-panel="compose"]').classList.add('active');
        document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
        $('panelCompose').classList.add('active');
        $('topbarTitle').textContent = 'Compose';
        // Update line nums
        const lines = $('postCode').value.split('\n');
        $('lineNums').innerHTML = lines.map((_, i) => i + 1).join('<br>');
        $('charCount').textContent = $('postCode').value.length;
        $('lineCount').textContent = lines.length;
        $('postTitle').focus();
        toast('Post loaded for editing.', 'info');
    }

    function cancelEditMode() {
        editingPostId = null;
        $('editModeBanner').style.display = 'none';
        $('postBtn').innerHTML = '<i class="fa-solid fa-paper-plane"></i> Post Snippet';
        $('postFeedback').innerHTML = '';
    }

    /* ── POSTS RENDER ── */
    function updatePostBadge() { $('postCountBadge').textContent = posts.length; }

    function renderPosts() {
        const grid = $('postsGrid');
        if (!posts.length) {
            grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><i class="fa-solid fa-inbox"></i><p>No posts yet. Head to Compose!</p></div>';
            return;
        }
        grid.innerHTML = posts.map(p => `
        <div class="post-card">
            <div class="post-card-header">
                <div>
                    <div class="post-lang-badge"><i class="fa-solid fa-code"></i> ${esc(p.lang || 'text')}</div>
                    <div class="post-title" style="margin-top:6px;">${esc(p.title)}</div>
                </div>
            </div>
            <div class="post-card-code">${esc(p.code)}</div>
            <div class="post-card-footer">
                <div class="post-time"><i class="fa-regular fa-clock"></i> ${timeAgo(p.createdAt)}${p.updatedAt ? ' <span style="color:var(--accent2);margin-left:4px;font-size:0.68rem;">(edited)</span>' : ''}</div>
                <button class="btn btn-ghost btn-xs copy-post-btn" data-code="${esc(p.code)}"><i class="fa-regular fa-copy"></i></button>
                <button class="btn btn-accent2 btn-xs edit-post-btn" data-id="${esc(p.id)}"><i class="fa-solid fa-pen"></i></button>
                <button class="btn btn-danger btn-xs del-post-btn" data-id="${esc(p.id)}"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>
    `).join('');

        grid.querySelectorAll('.copy-post-btn').forEach(btn => {
            btn.addEventListener('click', () => copyText(btn.dataset.code));
        });
        grid.querySelectorAll('.edit-post-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const post = posts.find(p => p.id === btn.dataset.id);
                if (post) enterEditMode(post);
            });
        });
        grid.querySelectorAll('.del-post-btn').forEach(btn => {
            btn.addEventListener('click', () => deletePost(btn.dataset.id));
        });
    }

    function deletePost(id) {
        modal(`
        <div class="modal-title"><i class="fa-solid fa-trash" style="color:var(--danger);margin-right:8px;"></i>Delete Post?</div>
        <div class="modal-sub">This snippet will be permanently removed from your public page.</div>
        <div class="modal-actions">
            <button class="btn btn-ghost" id="mc">Cancel</button>
            <button class="btn btn-danger" id="mo"><i class="fa-solid fa-trash"></i> Delete</button>
        </div>
    `, bg => {
            bg.querySelector('#mc').onclick = () => bg.remove();
            bg.querySelector('#mo').onclick = async () => {
                bg.remove();
                try { await db.collection('posts').doc(id).delete(); toast('Post deleted.', 'success'); }
                catch (e) { toast(e.message, 'error'); }
            };
        });
    }

    /* ── SHARE LINK PANEL ── */
    function renderSharePanel() {
        const active = shareActive && shareCode;
        const url = active ? publicUrl(shareCode) : '—';
        const bannerUrl = $('bannerUrl');
        bannerUrl.textContent = url;
        bannerUrl.className = 'link-banner-url' + (active ? '' : ' terminated');
        bannerUrl.onclick = () => { if (active) copyText(url); };
        $('bannerIcon').className = 'link-banner-icon' + (active ? '' : ' dead');
        $('bannerIcon').innerHTML = active ? '<i class="fa-solid fa-link"></i>' : '<i class="fa-solid fa-link-slash"></i>';
        $('statusDot').className = 'status-dot' + (active ? '' : ' dead');
        $('statusText').textContent = active ? 'Active' : 'Terminated';
    }

    $('copyLinkBtn').addEventListener('click', () => {
        if (!shareCode || !shareActive) { toast('No active link.', 'warn'); return; }
        copyText(publicUrl(shareCode));
    });

    $('customizeLinkBtn').addEventListener('click', () => {
        modal(`
        <div class="modal-title"><i class="fa-solid fa-pen-to-square" style="color:var(--accent2);margin-right:8px;"></i>Customize Share Link</div>
        <div class="modal-sub">Set a custom 5-digit numeric code for your share link. Must be unique.</div>
        <div class="link-customize">
            <div class="link-customize-label">Your custom code</div>
            <div class="link-edit-row">
                <span class="link-prefix">${location.origin}${location.pathname}?u=</span>
                <input class="link-code-inp" id="customCodeInp" type="text" maxlength="5" placeholder="12345" value="${shareCode || ''}">
            </div>
            <div class="link-hint">5 digits only — e.g. 73819. Must be unique across all users.</div>
        </div>
        <div id="customCodeAlert"></div>
        <div class="modal-actions">
            <button class="btn btn-ghost" id="mc">Cancel</button>
            <button class="btn btn-accent2" id="mo"><i class="fa-solid fa-check"></i> Apply</button>
        </div>
    `, bg => {
            const inp = bg.querySelector('#customCodeInp');
            const alertEl = bg.querySelector('#customCodeAlert');
            // Only allow digits
            inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, ''); });
            bg.querySelector('#mc').onclick = () => bg.remove();
            bg.querySelector('#mo').onclick = async () => {
                const val = inp.value.trim();
                if (!isValid5Digit(val)) {
                    alertEl.innerHTML = '<div class="alert alert-err"><i class="fa-solid fa-triangle-exclamation"></i> Must be exactly 5 digits (0–9).</div>';
                    return;
                }
                if (val === shareCode) { bg.remove(); return; }
                // Check uniqueness
                const check = await db.collection('users').where('shareCode', '==', val).limit(1).get();
                if (!check.empty) {
                    alertEl.innerHTML = '<div class="alert alert-err"><i class="fa-solid fa-triangle-exclamation"></i> This code is already taken. Try another.</div>';
                    return;
                }
                try {
                    await db.collection('users').doc(user.uid).update({ shareCode: val, shareActive: true });
                    toast('Share link updated!', 'success');
                    bg.remove();
                } catch (e) { alertEl.innerHTML = `<div class="alert alert-err">${esc(e.message)}</div>`; }
            };
        });
    });

    $('regenLinkBtn').addEventListener('click', () => {
        modal(`
        <div class="modal-title"><i class="fa-solid fa-rotate" style="color:var(--warn);margin-right:8px;"></i>Regenerate Link?</div>
        <div class="modal-sub">Your old link will stop working immediately. A new random 5-digit link will be generated.</div>
        <div class="modal-actions">
            <button class="btn btn-ghost" id="mc">Cancel</button>
            <button class="btn btn-warn" id="mo"><i class="fa-solid fa-rotate"></i> Regenerate</button>
        </div>
    `, bg => {
            bg.querySelector('#mc').onclick = () => bg.remove();
            bg.querySelector('#mo').onclick = async () => {
                bg.remove();
                const newCode = uid5();
                try {
                    await db.collection('users').doc(user.uid).update({ shareCode: newCode, shareActive: true });
                    toast('New link generated!', 'success');
                } catch (e) { toast(e.message, 'error'); }
            };
        });
    });

    $('killLinkBtn').addEventListener('click', () => {
        modal(`
        <div class="modal-title"><i class="fa-solid fa-skull" style="color:var(--danger);margin-right:8px;"></i>Terminate Link?</div>
        <div class="modal-sub">Your public page will become inaccessible. Visitors will see a 404. Your posts remain saved — you can reactivate anytime by regenerating.</div>
        <div class="modal-actions">
            <button class="btn btn-ghost" id="mc">Cancel</button>
            <button class="btn btn-danger" id="mo"><i class="fa-solid fa-skull"></i> Terminate</button>
        </div>
    `, bg => {
            bg.querySelector('#mc').onclick = () => bg.remove();
            bg.querySelector('#mo').onclick = async () => {
                bg.remove();
                try {
                    // Set shareActive false AND clear shareCode from banner display
                    await db.collection('users').doc(user.uid).update({ shareActive: false });
                    toast('Link terminated.', 'warn');
                } catch (e) { toast(e.message, 'error'); }
            };
        });
    });

    /* ── SETTINGS ── */
    function bootSettings() {
        function makeToggle(btnId, inpId) {
            const btn = $(btnId); if (!btn) return;
            btn.addEventListener('click', () => {
                const inp = $(inpId), shown = inp.type === 'text';
                inp.type = shown ? 'password' : 'text';
                btn.innerHTML = shown ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
            });
        }
        makeToggle('toggleSetOldPass', 'setOldPass');
        makeToggle('toggleSetPass', 'setNewPass');
        makeToggle('toggleSetConf', 'setConfPass');

        $('setNewPass').addEventListener('input', function () {
            const sc = pwScore(this.value), colors = ['#ff4466', '#ffb347', '#3b82f6', '#00e5a0'];
            for (let i = 0; i < 4; i++) $('ps' + i).style.background = i < sc ? colors[sc - 1] : '';
        });

        $('saveProfileBtn').addEventListener('click', async () => {
            const name = $('setName').value.trim();
            const handle = $('setHandle').value.trim().replace(/[^a-zA-Z0-9_]/g, '');
            const bio = $('setBio').value.trim();
            if (!name) { toast('Name cannot be empty.', 'warn'); return; }
            try {
                await db.collection('users').doc(user.uid).update({ displayName: name, handle, bio });
                profile.displayName = name; profile.handle = handle; profile.bio = bio;
                $('navName').textContent = name;
                $('navAvatar').textContent = name.charAt(0).toUpperCase();
                $('setHandle').value = handle;
                toast('Profile saved!', 'success');
            } catch (e) { toast(e.message, 'error'); }
        });

        $('savePassBtn').addEventListener('click', async () => {
            const oldPass = $('setOldPass').value;
            const np = $('setNewPass').value;
            const cp = $('setConfPass').value;
            if (!oldPass) { toast('Enter your current password.', 'warn'); $('setOldPass').focus(); return; }
            if (!np) { toast('Enter a new password.', 'warn'); return; }
            if (np !== cp) { toast('Passwords do not match.', 'error'); return; }
            if (np.length < 6) { toast('Password too short (min 6).', 'warn'); return; }
            // Re-authenticate first
            try {
                const cred = firebase.auth.EmailAuthProvider.credential(user.email, oldPass);
                await user.reauthenticateWithCredential(cred);
                await user.updatePassword(np);
                $('setOldPass').value = ''; $('setNewPass').value = ''; $('setConfPass').value = '';
                for (let i = 0; i < 4; i++) $('ps' + i).style.background = '';
                toast('Password updated!', 'success');
            } catch (e) {
                if (e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') {
                    toast('Current password is incorrect.', 'error');
                } else {
                    toast(e.message, 'error');
                }
            }
        });

        $('savePrefsBtn').addEventListener('click', () => {
            userPrefs.defaultLang = $('setDefaultLang').value;
            userPrefs.tabSize = parseInt($('setTabSize').value);
            $('postLang').value = userPrefs.defaultLang;
            localStorage.setItem('cs_prefs', JSON.stringify(userPrefs));
            toast('Preferences saved!', 'success');
        });

        // Load prefs
        try {
            const saved = localStorage.getItem('cs_prefs');
            if (saved) { userPrefs = JSON.parse(saved); $('setDefaultLang').value = userPrefs.defaultLang || 'py'; $('setTabSize').value = String(userPrefs.tabSize || 2); }
        } catch (e) { }

        $('sendVerifyBtn').addEventListener('click', async () => {
            try { await user.sendEmailVerification(); toast('Verification email sent!', 'success'); }
            catch (e) { toast(e.message, 'error'); }
        });

        $('sendResetSettingsBtn').addEventListener('click', async () => {
            try { await auth.sendPasswordResetEmail(user.email); toast('Reset email sent!', 'success'); }
            catch (e) { toast(e.message, 'error'); }
        });

        $('exportDataBtn').addEventListener('click', async () => {
            const data = { profile: { displayName: profile.displayName, email: user.email, handle: profile.handle, bio: profile.bio }, posts: posts.map(p => ({ title: p.title, lang: p.lang, code: p.code, createdAt: p.createdAt ? p.createdAt.toDate().toISOString() : '' })) };
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = 'codeshare-export.json'; a.click();
            URL.revokeObjectURL(url);
            toast('Data exported!', 'success');
        });

        $('clearAllPostsBtn').addEventListener('click', () => {
            if (!posts.length) { toast('No posts to delete.', 'warn'); return; }
            modal(`
            <div class="modal-title"><i class="fa-solid fa-trash" style="color:var(--danger);margin-right:8px;"></i>Delete All Posts?</div>
            <div class="modal-sub">This will permanently delete all <strong>${posts.length}</strong> of your posts. This cannot be undone.</div>
            <div class="field" style="margin-top:14px;">
                <div class="inp-wrap"><i class="fa-solid fa-keyboard inp-icon"></i><input class="inp" id="clearConfInp" type="text" placeholder='Type "DELETE ALL"'></div>
            </div>
            <div class="modal-actions">
                <button class="btn btn-ghost" id="mc">Cancel</button>
                <button class="btn btn-danger" id="mo"><i class="fa-solid fa-trash"></i> Delete All</button>
            </div>
        `, bg => {
                bg.querySelector('#mc').onclick = () => bg.remove();
                bg.querySelector('#mo').onclick = async () => {
                    if (bg.querySelector('#clearConfInp').value !== 'DELETE ALL') { toast('Type "DELETE ALL" exactly.', 'error'); return; }
                    bg.remove();
                    const batch = db.batch();
                    posts.forEach(p => batch.delete(db.collection('posts').doc(p.id)));
                    try { await batch.commit(); toast('All posts deleted.', 'success'); }
                    catch (e) { toast(e.message, 'error'); }
                };
            });
        });

        $('deleteAccBtn').addEventListener('click', () => {
            modal(`
            <div class="modal-title"><i class="fa-solid fa-user-xmark" style="color:var(--danger);margin-right:8px;"></i>Delete Account?</div>
            <div class="modal-sub">This permanently deletes your account and all your posts. Type <strong>DELETE</strong> to confirm.</div>
            <div class="field" style="margin-top:14px;">
                <div class="inp-wrap"><i class="fa-solid fa-keyboard inp-icon"></i><input class="inp" id="delConfInp" type="text" placeholder="Type DELETE"></div>
            </div>
            <div class="modal-actions">
                <button class="btn btn-ghost" id="mc">Cancel</button>
                <button class="btn btn-danger" id="mo"><i class="fa-solid fa-user-xmark"></i> Delete Forever</button>
            </div>
        `, bg => {
                bg.querySelector('#mc').onclick = () => bg.remove();
                bg.querySelector('#mo').onclick = async () => {
                    if (bg.querySelector('#delConfInp').value !== 'DELETE') { toast('Type DELETE exactly.', 'error'); return; }
                    bg.remove();
                    try {
                        const batch = db.batch();
                        posts.forEach(p => batch.delete(db.collection('posts').doc(p.id)));
                        await batch.commit();
                        await db.collection('users').doc(user.uid).delete();
                        await user.delete();
                    } catch (e) {
                        if (e.code === 'auth/requires-recent-login') toast('Sign out and back in first.', 'warn');
                        else toast(e.message, 'error');
                    }
                };
            });
        });
    }

    /* ── PUBLIC VIEW ── */
    async function loadPublicView(code) {
        showScreen('public-view');
        $('publicPosts').innerHTML = `<div class="empty-state"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading…</p></div>`;

        try {
            const snap = await db.collection('users').where('shareCode', '==', code).limit(1).get();
            if (snap.empty) { showScreen('not-found'); return; }

            const ownerDoc = snap.docs[0];
            const ownerData = ownerDoc.data();
            if (!ownerData.shareActive) { showScreen('not-found'); return; }

            const ownerName = ownerData.displayName || 'Anonymous';
            const ownerHandle = ownerData.handle ? `@${ownerData.handle}` : '';
            $('publicOwnerLabel').innerHTML = `Posts by <strong>${esc(ownerName)}</strong>${ownerHandle ? ` <span style="color:var(--text3);font-size:0.76rem;">${esc(ownerHandle)}</span>` : ''}`;

            if (ownerData.bio) {
                const bioEl = $('publicOwnerBio');
                bioEl.style.display = 'block';
                bioEl.innerHTML = `<div style="background:var(--bg2);border:1px solid var(--line);border-radius:var(--r2);padding:14px 18px;font-size:0.83rem;color:var(--text2);line-height:1.6;"><i class="fa-solid fa-quote-left" style="color:var(--text3);margin-right:6px;"></i>${esc(ownerData.bio)}</div>`;
            }

            if (unsubPublicProfile) unsubPublicProfile();
            unsubPublicProfile = db.collection('users').doc(ownerDoc.id).onSnapshot(profileDoc => {
                if (!profileDoc.exists) { showScreen('not-found'); return; }
                const d = profileDoc.data();
                if (d.shareCode !== code || !d.shareActive) {
                    showScreen('not-found');
                    if (unsubPublicPosts) { unsubPublicPosts(); unsubPublicPosts = null; }
                    if (unsubPublicProfile) { unsubPublicProfile(); unsubPublicProfile = null; }
                }
            });

            if (unsubPublicPosts) unsubPublicPosts();
            unsubPublicPosts = db.collection('posts')
                .where('uid', '==', ownerDoc.id)
                .onSnapshot(postsSnap => {
                    const allPosts = postsSnap.docs
                        .map(d => ({ id: d.id, ...d.data() }))
                        .sort((a, b) => {
                            const ta = a.createdAt ? a.createdAt.toMillis() : 0;
                            const tb = b.createdAt ? b.createdAt.toMillis() : 0;
                            return tb - ta;
                        })
                        .slice(0, 50);

                    if (!allPosts.length) {
                        $('publicPosts').innerHTML = `<div class="empty-state"><i class="fa-regular fa-file-code"></i><p>No posts yet.</p></div>`;
                        return;
                    }

                    $('publicPosts').innerHTML = `<div class="public-tiles">${allPosts.map(p => `
                    <div class="public-tile" data-id="${esc(p.id)}">
                        <div class="public-tile-header">
                            <div class="public-tile-title">${esc(p.title)}</div>
                            <span class="chip blue"><i class="fa-solid fa-code"></i> ${esc(p.lang || 'text')}</span>
                        </div>
                        <div class="public-tile-preview">${esc(p.code)}</div>
                        <div class="public-tile-footer">
                            <span class="chip"><i class="fa-regular fa-clock"></i> ${timeAgo(p.createdAt)}</span>
                            <span class="public-tile-view"><i class="fa-solid fa-expand"></i> View</span>
                        </div>
                    </div>
                `).join('')}</div>`;

                    // Tile click → open code modal
                    document.querySelectorAll('.public-tile').forEach(tile => {
                        tile.addEventListener('click', () => {
                            const post = allPosts.find(p => p.id === tile.dataset.id);
                            if (post) openCodeModal(post);
                        });
                    });
                }, err => {
                    $('publicPosts').innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation" style="color:var(--danger);"></i><p>${esc(err.message)}</p></div>`;
                });

        } catch (e) {
            $('publicPosts').innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation" style="color:var(--danger);"></i><p>${esc(e.message)}</p></div>`;
        }
    }

    function openCodeModal(post) {
        const bg = document.createElement('div');
        bg.className = 'modal-bg';
        bg.innerHTML = `
        <div class="modal modal-wide code-modal">
            <div class="code-modal-header">
                <div>
                    <div class="code-modal-title">${esc(post.title)}</div>
                    <div style="margin-top:5px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <span class="chip blue"><i class="fa-solid fa-code"></i> ${esc(post.lang || 'text')}</span>
                        <span class="chip"><i class="fa-regular fa-clock"></i> ${timeAgo(post.createdAt)}</span>
                        ${post.updatedAt ? '<span class="chip green">edited</span>' : ''}
                    </div>
                </div>
                <div class="code-modal-close" id="closeCodeModal"><i class="fa-solid fa-xmark"></i></div>
            </div>
            <div class="code-modal-wrap">
                <div class="code-modal-bar">
                    <span class="code-modal-lang">${esc(post.lang || 'text')}</span>
                    <button class="btn btn-ghost btn-xs" id="copyModalCode"><i class="fa-regular fa-copy"></i> Copy Code</button>
                </div>
                <div class="code-modal-code">${esc(post.code)}</div>
            </div>
        </div>
    `;
        bg.addEventListener('click', e => { if (e.target === bg) bg.remove(); });
        bg.querySelector('#closeCodeModal').onclick = () => bg.remove();
        bg.querySelector('#copyModalCode').onclick = () => copyText(post.code);
        document.body.appendChild(bg);
    }

})();