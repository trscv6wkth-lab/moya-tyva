const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-menu');

if (menuButton && navigation) {
  const openMenu = (open) => {
    menuButton.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('is-open', open);
  };

  menuButton.addEventListener('click', () => {
    openMenu(menuButton.getAttribute('aria-expanded') === 'false');
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      openMenu(false);
      menuButton.focus();
    }
  });
}
