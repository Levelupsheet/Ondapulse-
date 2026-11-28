const lessons = [
  ['quotes', 'Quotes, spreads, and order types',
    'The bid is a quoted buying price and the ask is a quoted selling price. The difference is the spread. Market orders prioritize execution, and fills may differ from the displayed quote. Limit orders set a price boundary and may go unfilled.',
    'Which order type sets a maximum purchase price?', ['Market buy', 'Limit buy'], 1],
  ['ipo', 'IPOs and newly observed listings',
    'A registration filing describes securities and offering terms. It can precede pricing, trading, amendments, or withdrawal. OndaPulse first-observed dates indicate when a provider feed first showed an asset.',
    'What does first observed describe?', ['Feed detection', 'Verified first trade'], 0],
  ['fundamentals', 'Stocks, ETFs, and dilution',
    'A stock represents an ownership interest in a company. An ETF is a fund that trades on an exchange. If a company issues new shares, an unchanged share count can represent a smaller ownership percentage. Review split history and issuance terms when comparing reported counts.',
    'What should you check before attributing a share-count change to new issuance?', ['Ticker length', 'Split history and issuance terms'], 1],
  ['wallets', 'Wallets and decentralized exchanges',
    'A wallet uses credentials to authorize transactions. Share public addresses when receiving funds. Keep recovery material private. A DEX quote can change before execution, and slippage describes how execution differs from the expected price.',
    'What can you normally share to receive funds on the correct network?', ['Public address', 'Recovery phrase'], 0],
  ['scores', 'Reading OndaScore and risk flags',
    'OndaScore combines observed momentum and liquidity. Coverage depends on the available sources. Risk and data confidence are separate dimensions. An empty risk checklist can reflect gaps in coverage.',
    'Does a high OndaScore estimate the probability of profit?', ['Yes', 'No'], 1],
  ['returns', 'Portfolio risk and hypothetical results',
    'Concentration describes how much exposure sits in a small number of holdings or related assets. A what-if comparison uses an assumed position and a selected price. Its value may exclude future costs, distributions and transaction constraints.',
    'How should you label the value of shares sold earlier at today’s quote?', ['Hypothetical if-held value', 'Actual sale proceeds'], 0]
];

const progressKey = 'ondapulse.academy.v1';
const completed = new Set();
try {
  const stored = JSON.parse(localStorage.getItem(progressKey) ?? '[]');
  if (Array.isArray(stored)) for (const [id] of lessons) if (stored.includes(id)) completed.add(id);
} catch { /* Lessons work with browser storage disabled. */ }

const progress = document.querySelector('#progress');
const search = document.querySelector('#lesson-search');
const list = document.querySelector('#lessons');
function updateProgress() {
  progress.textContent = completed.size + ' of ' + lessons.length + ' lessons completed';
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

for (const [id, title, content, question, answers, correct] of lessons) {
  const section = document.createElement('section');
  const feedback = element('p', completed.has(id) ? 'Completed' : '');
  feedback.setAttribute('role', 'status');
  const choices = document.createElement('div');
  choices.className = 'top-actions';
  for (const [index, answer] of answers.entries()) {
    const button = element('button', answer);
    button.type = 'button';
    button.addEventListener('click', () => {
      if (index !== correct) {
        feedback.textContent = 'Review the lesson and try again.';
        return;
      }
      completed.add(id);
      feedback.textContent = 'Correct. Lesson completed.';
      try { localStorage.setItem(progressKey, JSON.stringify([...completed])); }
      catch { feedback.textContent += ' Browser storage is unavailable.'; }
      updateProgress();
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
