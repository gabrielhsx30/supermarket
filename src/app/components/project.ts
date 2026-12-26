import { Component } from '@angular/core';
import { Reveal } from '../motion/reveal';

/** What the project is, the problems it solves and what it is made of. */
@Component({
  selector: 'app-project',
  imports: [Reveal],
  template: `
    <section id="projeto">
      <div>
        <h2 appReveal>Por trás do balcão</h2>
        <p class="intro" appReveal>
          Um carrinho de compras parece simples até alguém digitar o preço de outro jeito ou a
          internet cair no meio do pagamento. Estes foram os problemas que valeu a pena resolver.
        </p>
        <dl>
          @for (item of solved; track item.title) {
            <div appReveal>
              <dt>{{ item.title }}</dt>
              <dd>{{ item.text }}</dd>
            </div>
          }
        </dl>
      </div>

      <div class="receipt" appReveal>
        <h3>Nota do projeto</h3>
        <ul>
          @for (item of stack; track item.name) {
            <li><strong>{{ item.name }}</strong><span>{{ item.use }}</span></li>
          }
        </ul>
        <p>O código está aberto no GitHub.</p>
      </div>
    </section>
  `,
  styleUrl: './project.css',
})
export class Project {
  readonly solved = [
    {
      title: 'Preço do jeito que vier',
      text: 'R$ 5,49, 1.234,56 ou 1,234.56: o campo entende os formatos brasileiro e americano e recusa o que não é preço.',
    },
    {
      title: 'Compra que falha no meio',
      text: 'Se a API cair durante a finalização, os itens já retirados voltam para o carrinho.',
    },
    {
      title: 'CEP que vale para a cidade toda',
      text: 'O endereço vem do ViaCEP. Quando o CEP não traz a rua, ou a busca sai do ar, os campos são liberados para digitar.',
    },
    {
      title: 'Pedido salvo com o mínimo',
      text: 'O pedido é conferido e salvo no servidor só com produtos, cidade e estado. Rua e número nem saem do navegador.',
    },
  ];

  readonly stack = [
    { name: 'Angular 20', use: 'interface' },
    { name: 'TypeScript', use: 'linguagem' },
    { name: 'RxJS', use: 'chamadas à API' },
    { name: 'CSS próprio', use: 'visual e animações' },
    { name: 'Netlify Functions', use: 'pedidos' },
    { name: 'Jasmine', use: 'testes' },
    { name: 'GitHub Actions', use: 'testes a cada push' },
  ];
}
