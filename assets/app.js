// رابط Google Apps Script الذي يستقبل بيانات الخريجين ويرد برقم التسجيل
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby3_tHQE67OhiRBMdeXoFCFDPOvsVSxKoL6fJXPQudtmbcNrXiACssRH92wC-w6gsHZKA/exec';
const RADIOS = ['grad_year', 'grade', 'employment_status'];
const FIELDS = ['full_name', 'national_id', 'address', 'phone', 'email', 'military_status', 'university_faculty', 'major', 'opportunity_type', 'experience_years', 'english_level', 'job_title', 'skills', 'linkedin_url'];
const $ = (id) => document.getElementById(id);
const form = $('gradForm');
const val = (id) => $(id).value.trim();
const picked = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value ?? '';
const plain = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\s-]/g, '');
const digits = (s) => plain(s).replace(/[^\d+]/g, '').replace(/^(\+|00)?20(?=1)/, '0');

// Century, a real birth date that is not in the future, and a known governorate code.
function validNid(value) {
  const m = value.match(/^([23])(\d\d)(\d\d)(\d\d)(\d\d)\d{5}$/);
  if (!m) return false;
  const [y, mo, d] = [(m[1] === '2' ? 1900 : 2000) + +m[2], +m[3], +m[4]];
  const born = new Date(y, mo - 1, d);
  const gov = +m[5];
  return born.getMonth() === mo - 1 && born.getDate() === d && born <= new Date()
    && ((gov >= 1 && gov <= 4) || (gov >= 11 && gov <= 19) || (gov >= 21 && gov <= 29) || (gov >= 31 && gov <= 35) || gov === 88);
}
const RULES = {
  full_name: () => val('full_name').length > 4,
  national_id: () => validNid(plain(val('national_id'))),
  address: () => val('address').length > 1,
  phone: () => /^(01[0125]\d{8}|\+[1-9]\d{8,14})$/.test(digits(val('phone'))),
  email: () => !val('email') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email')),
  military_status: () => !!val('military_status'),
  grad_year: () => !!picked('grad_year'),
  university_faculty: () => val('university_faculty').length > 1,
  major: () => val('major').length > 1,
  grade: () => !!picked('grade'),
  employment_status: () => !!picked('employment_status'),
  opportunity_type: () => !!val('opportunity_type'),
  experience_years: () => !!val('experience_years'),
  english_level: () => !!val('english_level'),
  linkedin_url: () => !val('linkedin_url') || /^https?:\/\/\S+$/i.test(val('linkedin_url')),
  consent: () => $('consent').checked,
};
function mark(id) {
  const ok = RULES[id]();
  $('f_' + id).classList.toggle('bad', !ok);
  $(id)?.setAttribute('aria-invalid', String(!ok));
  return ok;
}
Object.keys(RULES).forEach((id) => {
  const recheck = () => { if ($('f_' + id).classList.contains('bad')) mark(id); };
  $('f_' + id).addEventListener('input', recheck);
  $('f_' + id).addEventListener('change', recheck);
});

function payload() {
  const data = {};
  FIELDS.forEach((k) => { data[k] = val(k); });
  RADIOS.forEach((k) => { data[k] = picked(k); });
  data.phone = digits(data.phone);
  data.national_id = plain(data.national_id);
  data.website = $('website').value;
  return data;
}
function notice(text) { $('noticeText').textContent = text; $('notice').hidden = !text; }

const REASONS = {
  invalid: 'راجع البيانات المطلوبة ثم أعد الإرسال.',
  busy: 'النظام مشغول الآن. انتظر دقيقة ثم أعد الإرسال.',
  duplicate: 'هذا الرقم القومي مسجّل من قبل. لو تريد تعديل بياناتك، تواصل مع المكتب.',
  limit: 'سُجّلت عدة أسماء من هذا الرقم خلال ساعة. حاول لاحقًا.',
};
// The same data keeps the same id, so sending again after a lost reply is not recorded twice.
let attempt = { body: '', id: '' };

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  notice('');
  const bad = Object.keys(RULES).filter((id) => !mark(id));
  if (bad.length) {
    notice(bad.length === 1 ? 'يوجد حقل واحد يحتاج مراجعة.' : 'توجد حقول تحتاج مراجعة، وهي محددة بالأحمر.');
    ($(bad[0]) ?? form.querySelector(`input[name="${bad[0]}"]`)).focus();
    return;
  }
  // Never transmit citizen data unless a challenge token is present.
  let challenge = '';
  try { challenge = window.turnstile?.getResponse() ?? ''; } catch {}
  if (!challenge || typeof challenge !== 'string' || challenge.length > 2048) {
    notice('أكمل التحقق الأمني أولًا. بياناتك ما زالت موجودة في الصفحة.');
    return;
  }
  const data = payload();
  const body = JSON.stringify(data);
  if (attempt.body !== body) attempt = { body, id: crypto.randomUUID() };
  const button = $('submitBtn');
  button.disabled = true;
  $('submitBtnText').textContent = 'جارٍ التسجيل…';
  let reply = null;
  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...data, client_id: attempt.id, turnstile_token: challenge }),
      signal: AbortSignal.timeout(30000),
    });
    reply = await res.json();
  } catch { /* no readable reply: never reported as success */ }
  try { window.turnstile?.reset(); } catch {}
  button.disabled = false;
  $('submitBtnText').textContent = 'تسجيل البيانات';
  if (reply?.ok === true && reply.ref) {
    $('ref').textContent = reply.ref;
    form.hidden = true;
    $('successView').hidden = false;
    $('successView').focus();
    return;
  }
  if (reply?.error === 'challenge') { notice('لم ينجح التحقق الأمني. أعد التحقق وحاول مرة أخرى.'); return; }
  if (reply?.ok === false) notice(REASONS[reply.error] ?? 'لم تُسجَّل بياناتك بسبب عطل في النظام. ما كتبته ما زال موجودًا في الصفحة. حاول بعد قليل.');
  else notice('لم يصلنا تأكيد بالتسجيل. ما كتبته ما زال موجودًا في الصفحة. تأكد من الإنترنت ثم أعد الإرسال.');
});

$('copyRef').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  try { await navigator.clipboard.writeText($('ref').textContent); button.textContent = 'تم النسخ'; } catch { button.textContent = 'تعذّر النسخ'; }
  setTimeout(() => { button.textContent = 'نسخ الرقم'; }, 2000);
});
$('resetBtn').addEventListener('click', () => {
  form.reset(); attempt = { body: '', id: '' }; notice('');
  $('successView').hidden = true; form.hidden = false;
  scrollTo({ top: 0 });
});
