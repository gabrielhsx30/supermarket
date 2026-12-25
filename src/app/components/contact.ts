import { Component } from '@angular/core';
import { Reveal } from '../motion/reveal';

@Component({
  selector: 'app-contact',
  imports: [Reveal],
  template: `
    <footer id="contato">
      <h2 appReveal>Feito por Gabriel de Holanda</h2>
      <div class="links" appReveal>
        <a class="btn btn-yellow" href="https://github.com/gabrielhsx30" target="_blank" rel="noopener">
          <i class="fa-brands fa-github" aria-hidden="true"></i> Ver GitHub
        </a>
        <a class="btn" href="https://github.com/gabrielhsx30/supermarket" target="_blank" rel="noopener">
          <i class="fa-solid fa-code" aria-hidden="true"></i> Ver código deste projeto
        </a>
      </div>
      <small>Supermarket é uma loja fictícia. As fotos foram geradas por IA.</small>
    </footer>
  `,
  styleUrl: './contact.css',
})
export class Contact {}
