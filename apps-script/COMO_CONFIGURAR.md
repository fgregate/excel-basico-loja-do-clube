# Como configurar o recebimento de notas — Loja do Clube (Excel Básico)

O exercício dos alunos envia a nota para uma **planilha do Google** por meio de um *Google Apps Script*. O professor consulta tudo no `professor.html`.

## 1. Criar a planilha
1. Acesse <https://sheets.google.com> e crie uma planilha em branco (ex.: `Loja do Clube - Excel Básico - Notas`).
2. Não precisa criar abas nem cabeçalhos: **uma aba por turma é criada automaticamente** na primeira entrega.

## 2. Colar o script
1. Na planilha: **Extensões › Apps Script**.
2. Apague o código padrão e cole **todo** o conteúdo de `apps-script/Codigo.gs`.
3. No topo, troque o valor de `SENHA_PROFESSOR` por uma senha sua:
   ```js
   const SENHA_PROFESSOR = "minha-senha-forte-aqui";
   ```
4. Salve (💾 ou `Ctrl+S`).

> A senha existe **somente** no `Codigo.gs`. O `professor.html` pede a senha na tela e o Apps Script é quem valida.

## 3. Implantar como App da Web
1. **Implantar › Nova implantação**.
2. Engrenagem ⚙ › tipo **App da Web**.
3. **Executar como:** *Eu* (sua conta).
4. **Quem pode acessar:** **Qualquer pessoa**.
5. Clique em **Implantar** e autorize o acesso.
6. Copie a **URL do app da Web** — termina em `/exec`.

## 4. Onde colar a URL
- **Para os alunos:** abra `js/exercicio.js` e cole a URL na constante `CONFIG.urlApi`.
- **Para o professor:** abra `professor.html`, cole a URL no campo **URL do Apps Script** e digite a senha.

## 5. Ao publicar no GitHub Pages — NÃO publique
- `GABARITO-PROFESSOR.md`
- a pasta `ferramentas/`

O arquivo `.gitignore` já está configurado para ignorá-los.
