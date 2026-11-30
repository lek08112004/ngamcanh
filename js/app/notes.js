// Your own notes, written at the cabin table: plain text only (textContent, never read as HTML),
// control characters removed, 280 characters each, twelve at most, newest first. Saved in the
// progress as 'base36 time|text' (home.notes), so they go into the backup file and, when it is on,
// the cloud copy (the box says so, and that they are not encrypted). Split out of main.js.
export function createNotes({ $, store, toast, firstTime, cloudEnabled, onClose }) {
  const notesBox = $('notesBox'), notesText = $('notesText');
  const NOTE_MAX = 12, NOTE_LEN = 280;
  const notesUi = { edit: '', armed: '', armT: 0, ret: null };
  const cleanNote = (t) => String(t).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, NOTE_LEN);
  const readNotes = () => store.get('home.notes', []).map((n) => { const i = n.indexOf('|'); return i > 0 ? { id: n.slice(0, i), text: n.slice(i + 1) } : null; }).filter(Boolean);
  const writeNotes = (list) => store.set('home.notes', list.slice(0, NOTE_MAX).map((n) => `${n.id}|${n.text}`));
  function noteDate(id) {
    const t = parseInt(id, 36);
    if (!Number.isFinite(t)) return '';
    const d = new Date(t);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
  function renderNotes() {
    const notes = readNotes(), list = $('notesList');
    list.textContent = '';
    for (const n of notes) {
      const li = document.createElement('li');
      const meta = document.createElement('span'); meta.className = 'note-date'; meta.textContent = noteDate(n.id);
      const p = document.createElement('p'); p.textContent = n.text;
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'chip'; edit.textContent = 'Sửa';
      edit.addEventListener('click', () => { notesUi.edit = n.id; notesText.value = n.text; syncNoteForm(); notesText.focus(); });
      const del = document.createElement('button'); del.type = 'button'; del.className = 'chip';
      del.textContent = notesUi.armed === n.id && performance.now() < notesUi.armT ? 'Xoá thật?' : 'Xoá';
      del.addEventListener('click', () => {
        if (notesUi.armed === n.id && performance.now() < notesUi.armT) {
          writeNotes(readNotes().filter((x) => x.id !== n.id));
          if (notesUi.edit === n.id) { notesUi.edit = ''; notesText.value = ''; }
          notesUi.armed = '';
          toast('Đã xoá ghi chú');
        } else { notesUi.armed = n.id; notesUi.armT = performance.now() + 4000; }
        renderNotes();
        $('notesList').querySelector(`[data-id="${n.id}"] .chip:last-child`)?.focus();
      });
      li.dataset.id = n.id;
      li.append(meta, p, edit, del);
      list.append(li);
    }
    $('notesEmpty').classList.toggle('hidden', notes.length > 0);
    syncNoteForm();
  }
  function syncNoteForm() {
    const n = readNotes().length, len = notesText.value.length;
    $('notesCount').textContent = `${len}/${NOTE_LEN} · ${n}/${NOTE_MAX} ghi chú`;
    const full = !notesUi.edit && n >= NOTE_MAX;
    $('notesSave').disabled = full || !cleanNote(notesText.value);
    $('notesSave').textContent = notesUi.edit ? 'Lưu chỗ sửa' : 'Lưu ghi chú';
    $('notesCancel').classList.toggle('hidden', !notesUi.edit);
    $('notesFull').classList.toggle('hidden', !full);
  }
  function openNotes(on) {
    if (!on) {
      if (notesBox.classList.contains('hidden')) return;
      notesBox.classList.add('hidden');
      onClose();
      if (notesUi.ret && document.contains(notesUi.ret)) notesUi.ret.focus({ preventScroll: true });
      notesUi.ret = null;
      return;
    }
    notesUi.ret = document.activeElement;
    notesUi.edit = ''; notesUi.armed = '';
    notesText.value = '';
    $('notesWhere').textContent = cloudEnabled()
      ? 'Ghi chú nằm trong bản lưu của trò chơi trên trình duyệt này và đi theo file sao lưu. Bản sao trên mây đang bật, nên chúng cũng được gửi lên cùng tiến trình (không mã hoá riêng). Đừng ghi điều gì quá riêng tư.'
      : 'Ghi chú nằm trong bản lưu của trò chơi trên trình duyệt này và đi theo file sao lưu. Không mã hoá riêng; ai dùng chung máy và trình duyệt này có thể đọc được.';
    notesBox.classList.remove('hidden');
    renderNotes();
    notesText.focus({ preventScroll: true });
  }
  notesText.addEventListener('input', syncNoteForm);
  $('notesSave').addEventListener('click', () => {
    const text = cleanNote(notesText.value);
    if (!text) return;
    const notes = readNotes();
    if (notesUi.edit) {
      const n = notes.find((x) => x.id === notesUi.edit);
      if (n) n.text = text;
      writeNotes(notes);
      toast('Đã lưu chỗ sửa');
    } else {
      if (notes.length >= NOTE_MAX) return;
      writeNotes([{ id: Date.now().toString(36), text }, ...notes]);
      firstTime('note', 'Dòng ghi chú đầu tiên của bạn trong cuốn sổ trên bàn');
      toast('Đã lưu ghi chú');
    }
    notesUi.edit = ''; notesText.value = '';
    renderNotes();
  });
  $('notesCancel').addEventListener('click', () => { notesUi.edit = ''; notesText.value = ''; syncNoteForm(); });
  $('notesClose').addEventListener('click', () => openNotes(false));

  return { box: notesBox, open: openNotes, render: renderNotes };
}
