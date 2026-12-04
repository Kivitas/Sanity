'use strict';
// Go back if there is somewhere to go; otherwise open Google.
document.getElementById('back').addEventListener('click', () => {
  if (history.length > 1) history.back();
  else location.assign('https://www.google.com/');
});
