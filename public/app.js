const $ = (id) => document.getElementById(id);
let editingId = null; // null이면 새로 쓰기, 값이 있으면 수정

async function api(url, method = 'GET', data) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data && JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json;
}

function make(tag, text, props = {}) {
  const el = Object.assign(document.createElement(tag), props);
  el.textContent = text; // 입력한 글이 HTML로 실행되지 않게 함
  return el;
}

function resetForm() {
  editingId = null;
  $('form').reset();
  $('date').value = new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD
  $('save').textContent = '저장하기';
  $('cancel').hidden = true;
}

async function load() {
  const diaries = await api('/api/diaries');
  $('status').textContent = diaries.length ? '' : '아직 일기가 없어요. 첫 일기를 써 보세요.';
  $('list').replaceChildren(...diaries.map((d) => {
    const card = document.createElement('article');
    const edit = make('button', '수정', { className: 'sub' });
    const del = make('button', '삭제', { className: 'sub' });
    edit.onclick = () => {
      editingId = d._id;
      for (const key of ['date', 'title', 'content']) $(key).value = d[key];
      $('save').textContent = '수정 저장';
      $('cancel').hidden = false;
      scrollTo(0, 0);
    };
    del.onclick = () => run(async () => {
      if (!confirm('이 일기를 삭제할까요?')) return;
      await api(`/api/diaries/${d._id}`, 'DELETE');
      if (editingId === d._id) resetForm();
      await load();
    });
    card.append(make('time', d.date), make('h2', d.title),
      make('p', d.content, { className: 'body' }), edit, del);
    return card;
  }));
}

// 오류가 나면 화면에 알려줌
const run = (job) => job().catch((e) => { $('status').textContent = e.message; });

$('form').onsubmit = (event) => {
  event.preventDefault();
  run(async () => {
    const data = { date: $('date').value, title: $('title').value, content: $('content').value };
    $('save').disabled = true;
    try {
      if (editingId) await api(`/api/diaries/${editingId}`, 'PUT', data);
      else await api('/api/diaries', 'POST', data);
      resetForm();
      await load();
    } finally {
      $('save').disabled = false;
    }
  });
};
$('cancel').onclick = resetForm;

resetForm();
run(load);
