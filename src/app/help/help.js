const sections = [...document.querySelectorAll('#help-topics section')];
const search = document.querySelector('#help-search');
const results = document.querySelector('#help-results');

search.addEventListener('input', () => {
  const term = search.value.trim().toLowerCase();
  for (const section of sections) section.hidden = !section.textContent.toLowerCase().includes(term);
  const matches = sections.filter(section => !section.hidden).length;
  results.textContent = term ? (matches ? matches + ' matching topics' : 'No matching help topics') : '';
});
