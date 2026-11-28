/**
 * ============================================================================
 *  / — login & registration (email + password, or Google)
 * ============================================================================
 *  Left  : brand + three icon chips (what the app does, no paragraphs).
 *  Right : the 3D card with Sign in / Create account tabs.
 *  Auth calls live in src/lib/auth.js; error texts are mapped there too.
 */
/**
 * HOW TO EXTEND — Layout: .login-page grid → hero (brand, tagline, banner) + form card + footer. Colours/animation: "login" sections in style.css.
 */
import { h, toast, setTitle } from '../lib/ui.js';
import { BRAND } from '../config.js';
import { defaultBanner } from '../components/banner.js';
import { siteFooter } from '../components/footer.js';
import { icon } from '../lib/icons.js';
import { themeToggle } from '../components/navbar.js';
import { loginWithGoogle, loginWithEmail, registerWithEmail, resetPassword, authMessage } from '../lib/auth.js';

const googleLogo = () =>
  h('span', {
    html: '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>',
  });

export default function login(app) {
  setTitle('Sign in');
  let mode = 'login'; // login | register

  const name = h('input.input', { type: 'text', placeholder: 'Your name', autocomplete: 'name', maxlength: 60 });
  const email = h('input.input', { type: 'email', placeholder: 'you@example.com', autocomplete: 'email', inputmode: 'email', autocapitalize: 'off' });
  const pass = h('input.input', { type: 'password', placeholder: 'Password', autocomplete: 'current-password', minlength: 6 });
  const eye = h('button.eye', { type: 'button', 'aria-label': 'Show password', onclick: () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    eye.replaceChildren(icon(show ? 'eyeoff' : 'eye', 18));
    eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  } }, icon('eye', 18));
  const withIcon = (ic, input, extra) => h('div.input-ic', h('span.ic', icon(ic, 18)), input, extra);
  const error = h('div.form-error', { role: 'alert' });
  const nameField = h('label.field', h('span.field-label', 'Name'), withIcon('user', name));
  const submit = h('button.btn.btn-primary.btn-block.btn-lg', { type: 'submit' });
  const forgot = h('button.link-btn', { type: 'button', onclick: onForgot }, 'Forgot password?');
  const tabLogin = h('button.tab.active', { type: 'button', onclick: () => setMode('login') }, 'Sign in');
  const tabReg = h('button.tab', { type: 'button', onclick: () => setMode('register') }, 'Create account');

  function setMode(m) {
    mode = m;
    error.textContent = '';
    tabLogin.classList.toggle('active', m === 'login');
    tabReg.classList.toggle('active', m === 'register');
    nameField.hidden = m === 'login';
    forgot.hidden = m === 'register';
    pass.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    submit.textContent = m === 'login' ? 'Sign in' : 'Create account';
  }

  async function busy(btn, fn) {
    error.textContent = '';
    btn.disabled = true;
    try {
      await fn();
    } catch (e) {
      error.textContent = authMessage(e);
    } finally {
      btn.disabled = false;
    }
  }

  async function onForgot() {
    if (!email.value.trim()) return (error.textContent = 'Type your email above first, then tap “Forgot password?”');
    await busy(submit, async () => {
      await resetPassword(email.value.trim());
      toast('Password reset email sent', 'success', 4000);
    });
  }

  const form = h(
    'form.login-card',
    {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        if (mode === 'register' && !name.value.trim()) return (error.textContent = 'Please enter your name.');
        if (!email.value.trim() || !pass.value) return (error.textContent = 'Enter your email and password.');
        busy(submit, () =>
          mode === 'login'
            ? loginWithEmail(email.value.trim(), pass.value)
            : registerWithEmail(name.value.trim(), email.value.trim(), pass.value)
        );
      },
    },
    h('div.tabs', tabLogin, tabReg),
    nameField,
    h('label.field', h('span.field-label', 'Email'), withIcon('mail', email)),
    h('label.field', h('span.field-label', 'Password'), withIcon('lock', pass, eye)),
    error,
    submit,
    h('div.center', forgot),
    h('div.or', h('span', 'or')),
    h('button.btn.btn-outline.btn-block.btn-lg', { type: 'button', onclick: (e) => busy(e.currentTarget, loginWithGoogle) }, googleLogo(), 'Continue with Google')
  );

  // three icon chips instead of sentences: notes · files · share link
  const chip = (ic, label, cls) => h('li.feat' + cls, { title: label }, h('span.feat-ic', icon(ic, 22)), h('b', null, label));

  app.replaceChildren(
    h('main.login-page',
      h('div.login-theme', themeToggle()),
      h('section.login-hero',
        h('div.login-brand', h('span.logo', BRAND.logo), h('h1', 'Notes')),
        // the EUB-CSE banner as a 3D showcase card
        h('p.hero-tag', 'Write. ', h('span', null, 'Share.'), ' Download.'),
        h('div.hero-stage',
          h('div.hero-banner', defaultBanner()),
          // floating icon cards around the banner (purely decorative)
          h('span.fl.fl1', icon('notes', 20)), h('span.fl.fl2', icon('folder', 20)), h('span.fl.fl3', icon('link', 20))),
        h('ul.feats', chip('notes', 'Notes', ''), chip('folder', 'Files', ''), chip('link', 'Share', ''))),
      form,
      h('div.login-foot', siteFooter()))
  );
  setMode('login');

  // subtle 3D tilt that follows the pointer (desktop only)
  if (matchMedia('(hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const move = (e) => {
      const r = form.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      if (Math.abs(x) > 1.2 || Math.abs(y) > 1.2) return reset();
      form.style.transform = `perspective(900px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`;
    };
    const reset = () => (form.style.transform = '');
    document.addEventListener('pointermove', move);
    return () => document.removeEventListener('pointermove', move);
  }
}
