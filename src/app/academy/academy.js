import { lessons } from './lessons.js';


const progressKey = 'ondapulse.academy.v1';
const completed = new Set();
try {
  const stored = JSON.parse(localStorage.getItem(progressKey) ?? '[]');
  if (Array.isArray(stored)) for (const [id] of lessons) if (stored.includes(id)) completed.add(id);
} catch { /* Lessons work with browser storage disabled. */ }

const feedbackByLesson = new Map();
const syncState = document.querySelector('#sync-state');
const syncButton = document.querySelector('#sync-progress');
let accountProgress;
const remote = new Set();

async function syncRequest(body) {
  const response = await fetch('./api/academy/progress', body ? {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  } : {});
  if (!response.ok) throw new Error('Account progress is unavailable.');
  return response.json();
}

function mergeAccount(items) {
  for (const id of items) {
    remote.add(id);
    feedbackByLesson.get(id).textContent = 'Completed';
  }
  updateProgress();
}

const progress = document.querySelector('#progress');
const search = document.querySelector('#lesson-search');
const list = document.querySelector('#lessons');
function updateProgress() {
  progress.textContent = new Set([...completed, ...remote]).size + ' of ' + lessons.length + ' lessons completed';
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

for (const [id, title, content, question, answers, correct] of lessons) {
  const section = document.createElement('section');
  const feedback = element('p', completed.has(id) ? 'Completed' : '');
  feedbackByLesson.set(id, feedback);
  feedback.setAttribute('role', 'status');
  const choices = document.createElement('div');
  choices.className = 'top-actions';
  for (const [index, answer] of answers.entries()) {
    const button = element('button', answer);
    button.type = 'button';
    button.addEventListener('click', async () => {
      if (index !== correct) {
        feedback.textContent = 'Review the lesson and try again.';
        return;
      }
      completed.add(id);
      feedback.textContent = 'Correct. Lesson completed.';
      try { localStorage.setItem(progressKey, JSON.stringify([...completed])); }
      catch { feedback.textContent += ' Browser storage is unavailable.'; }
      updateProgress();
      if (accountProgress) {
        try { mergeAccount((await syncRequest({ completed: [id] })).completed); }
        catch { syncState.textContent = 'Saved in this browser. Account sync can be retried.'; }
      }
    });
    choices.append(button);
  }
  section.append(element('h2', title), element('p', content), element('h3', question), choices, feedback);
  list.append(section);
}
search.addEventListener('input', () => {
  const term = search.value.trim().toLowerCase();
  for (const section of list.children) section.hidden = !section.textContent.toLowerCase().includes(term);
});
updateProgress();

syncButton.addEventListener('click', async () => {
  try {
    mergeAccount((await syncRequest({ completed: [...completed] })).completed);
    syncState.textContent = 'Browser completions added to your account.';
  } catch (error) { syncState.textContent = error.message; }
});
syncRequest().then(data => {
  accountProgress = true;
  mergeAccount(data.completed);
  syncButton.hidden = false;
  syncState.textContent = 'Signed in. New quiz completions sync to your account.';
}).catch(() => {});
