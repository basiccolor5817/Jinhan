// 상태
let todos = JSON.parse(localStorage.getItem('todos') || '[]');
let currentFilter = 'all';

// DOM
const input = document.getElementById('todo-input');
const addBtn = document.getElementById('add-btn');
const list = document.getElementById('todo-list');
const countText = document.getElementById('count-text');
const clearDoneBtn = document.getElementById('clear-done-btn');
const filterBtns = document.querySelectorAll('.filter-btn');

// 오늘 날짜
const dateEl = document.getElementById('today-date');
const now = new Date();
dateEl.textContent = now.toLocaleDateString('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});

// 저장
function save() {
  localStorage.setItem('todos', JSON.stringify(todos));
}

// 렌더링
function render() {
  const filtered = todos.filter((t) => {
    if (currentFilter === 'active') return !t.done;
    if (currentFilter === 'done') return t.done;
    return true;
  });

  list.innerHTML = '';

  if (filtered.length === 0) {
    list.innerHTML = '';
    return;
  }

  filtered.forEach((todo) => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (todo.done ? ' done' : '');
    li.innerHTML = `
      <input type="checkbox" ${todo.done ? 'checked' : ''} data-id="${todo.id}" />
      <span class="todo-text">${escapeHtml(todo.text)}</span>
      <button class="delete-btn" data-id="${todo.id}" title="삭제">✕</button>
    `;
    list.appendChild(li);
  });

  const total = todos.length;
  const done = todos.filter((t) => t.done).length;
  countText.textContent = `${done} / ${total} 완료`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 추가
function addTodo() {
  const text = input.value.trim();
  if (!text) return;
  todos.unshift({ id: Date.now(), text, done: false });
  input.value = '';
  save();
  render();
}

addBtn.addEventListener('click', addTodo);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTodo();
});

// 체크 / 삭제 (이벤트 위임)
list.addEventListener('click', (e) => {
  const id = Number(e.target.dataset.id);

  if (e.target.type === 'checkbox') {
    const todo = todos.find((t) => t.id === id);
    if (todo) todo.done = e.target.checked;
    save();
    render();
  }

  if (e.target.classList.contains('delete-btn')) {
    todos = todos.filter((t) => t.id !== id);
    save();
    render();
  }
});

// 필터
filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

// 완료 항목 삭제
clearDoneBtn.addEventListener('click', () => {
  todos = todos.filter((t) => !t.done);
  save();
  render();
});

// 초기 렌더링
render();
