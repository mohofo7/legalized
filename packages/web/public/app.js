// Progressive enhancement only: every page works without this file.
for (const form of document.querySelectorAll('[data-scan-form]')) {
  const status = form.querySelector('[data-scan-status]');
  const button = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', (e) => {
    if (!form.querySelector('input[name="j"]:checked')) {
      e.preventDefault();
      status.textContent = 'Choose at least one of European Union, United States or Canada.';
      return;
    }
    if (button.getAttribute('aria-disabled') === 'true') return e.preventDefault();
    button.setAttribute('aria-disabled', 'true');
    button.textContent = 'Scanning…';
    status.textContent = 'Loading the page in a browser and running about 90 checks. This usually takes 10 to 30 seconds.';
  });
  // Restore the form when the user comes back with the Back button.
  addEventListener('pageshow', () => {
    button.removeAttribute('aria-disabled');
    button.textContent = 'Scan';
    status.textContent = '';
  });
}

const filter = document.querySelector('[data-filter]');
if (filter) {
  const select = filter.querySelector('select');
  const count = filter.querySelector('[data-filter-count]');
  const issues = [...filter.closest('section').querySelectorAll('.issue')];
  filter.hidden = false;
  select.addEventListener('change', () => {
    const law = select.value;
    let shown = 0;
    for (const li of issues) {
      const match = !law || li.dataset.laws.split(' ').includes(law);
      li.hidden = !match;
      if (match) shown++;
    }
    count.textContent = law ? `${shown} of ${issues.length} issues breach ${select.selectedOptions[0].text}` : '';
  });
}
