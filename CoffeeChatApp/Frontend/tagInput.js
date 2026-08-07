/* ============================================================
   Coffee Chat — tag-input.js
   Turns a wrapper div into a chip/tag input. Type a value and
   press Enter or comma to add it as a chip; click the × to remove.
   ============================================================ */

function createTagInput(wrapperEl, initialTags = []){
  let tags = [...initialTags];
  wrapperEl.innerHTML = '';

  const chipsHost = document.createElement('span');
  chipsHost.className = 'chips-host';
  chipsHost.style.display = 'contents';

  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = tags.length ? 'Add another…' : 'Type and press Enter…';

  function render(){
    wrapperEl.querySelectorAll('.chip').forEach(c => c.remove());
    tags.forEach((tag, i) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.innerHTML = `${escapeHtml(tag)} <button type="button" aria-label="Remove ${escapeHtml(tag)}">&times;</button>`;
      chip.querySelector('button').addEventListener('click', () => {
        tags.splice(i, 1); render();
      });
      wrapperEl.insertBefore(chip, input);
    });
    input.placeholder = tags.length ? 'Add another…' : 'Type and press Enter…';
  }

  function tryAdd(){
    const val = input.value.trim().replace(/,+$/,'');
    if (val && !tags.some(t => t.toLowerCase() === val.toLowerCase())){
      tags.push(val);
    }
    input.value = '';
    render();
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ','){
      e.preventDefault();
      tryAdd();
    } else if (e.key === 'Backspace' && !input.value && tags.length){
      tags.pop(); render();
    }
  });
  input.addEventListener('blur', () => { if (input.value.trim()) tryAdd(); });

  wrapperEl.appendChild(input);
  render();

  return {
    getTags: () => [...tags],
    setTags: (next) => { tags = [...next]; render(); }
  };
}