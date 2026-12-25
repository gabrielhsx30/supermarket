import { Component } from '@angular/core';
import { ScrollProgress } from '../motion/scroll-progress';

/** Pinned photo that turns from ingredients into the finished meal as the page scrolls. */
@Component({
  selector: 'app-story',
  imports: [ScrollProgress],
  template: `
    <section class="story" appScrollProgress="pin">
      <div class="stage">
        <div class="photos">
          <img src="img/ingredientes.webp" loading="lazy"
            alt="Feijão preto, arroz, couve, laranja, alho, cebola e linguiça sobre uma mesa azul" />
          <img class="after" src="img/feijoada.webp" loading="lazy"
            alt="A mesma mesa com a feijoada pronta, servida com arroz, couve e laranja" />
        </div>
        <div class="words">
          <p class="before-text">Entra<br />na lista.</p>
          <p class="after-text">Sai<br />no prato.</p>
        </div>
      </div>
    </section>
  `,
  styleUrl: './story.css',
})
export class Story {}
