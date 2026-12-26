# Chaveiro Pro para celular (Android)

O mesmo programa do PC, no celular, com os dois sempre iguais pelo Wi-Fi da loja.

## 1. Enviar para o GitHub

1. Entre em [github.com](https://github.com) com a sua conta e clique em **+ → New repository**.
2. Dê um nome ao repositório e clique em **Create repository**. Pode ser público ou privado.
3. Na página que abrir, clique no link **uploading an existing file**.
4. No Windows, abra a pasta `celular`, aperte **Ctrl+A** para selecionar tudo e arraste para a página do GitHub.
   Arraste o que está **dentro** da pasta `celular`, não a pasta em si.
5. Espere carregar tudo e clique em **Commit changes**.
6. Guarde a assinatura do aplicativo em segredo: abra **Settings → Secrets and variables → Actions → New repository secret**.
   Em **Name** escreva `ASSINATURA`. Em **Secret** cole o conteúdo do arquivo `programa do chaveiro\assinatura-do-celular\segredo.txt`.
   Clique em **Add secret**.
7. O site não aceita arrastar a pasta `.github`, que manda gerar o APK. Crie esse arquivo na mão: abra a aba **Actions**,
   clique em **set up a workflow yourself**, apague o texto que aparecer e cole o conteúdo do arquivo
   `celular\.github\workflows\gerar-apk.yml` (abra com o Bloco de Notas). Clique em **Commit changes**.

> **Nunca envie a pasta `assinatura-do-celular`.** Quem tiver a assinatura consegue fazer um aplicativo falso
> que instala por cima do seu. No segredo do GitHub ninguém consegue ver.

## 2. Pegar o APK

1. Clique na aba **Actions**. O trabalho **Gerar APK** começa sozinho. Espere a bolinha ficar verde ✅ (alguns minutos).
2. Volte para a página inicial do repositório e clique em **Releases**, no lado direito.
3. Baixe o arquivo `ChaveiroPro-Celular-....apk`.

Para instalar, abra o arquivo no celular. Você pode baixar direto pelo celular (entrando na sua conta do GitHub)
ou baixar no PC e mandar por cabo ou WhatsApp. O Android vai pedir para permitir a instalação desse tipo de
arquivo: é normal para aplicativo que não vem da Play Store.

## 3. Atualizar o programa do PC

A ligação com o celular precisa da versão 2.6.0 no PC (os dois na mesma versão, para preço e local passarem de um para o outro). Feche o Chaveiro Pro e instale:

`programa do chaveiro\dist\ChaveiroPro-Setup-2.6.0.exe`

Suas chaves, estoque e fotos continuam.

## 4. Ligar o celular ao PC

1. No PC, entre no **Modo Admin** e clique em **📱 Celular**.
2. Clique em **Ativar ligação com o celular**. Se o Windows perguntar do firewall, marque **Redes privadas** e clique em **Permitir acesso**.
3. No celular, no mesmo Wi-Fi do PC, toque em **Mais → Ligação com o PC → Ler QR Code** e aponte para a tela.

Pronto. Só precisa fazer isso uma vez. Dá para ligar mais de um celular.

### Como os dois trabalham juntos

- Passam de um para o outro: chaves, conversões, preço, local na parede, estoque, pedido, notas, favoritos, cópias, giro e fotos.
- Sem Wi-Fi ou com o PC desligado, o celular funciona sozinho. Quando os dois se encontram, tudo é acertado.
- Se os dois mexerem no estoque da mesma chave, as contas são somadas: um não apaga o que o outro fez.
- Se os dois mudarem o mesmo texto (nome ou nota, por exemplo), vale o que o celular mandar.
- **Restaurar Backup** e **Zerar** só funcionam no PC enquanto o celular estiver ligado a ele.
- Antes de receber mudanças do celular, o PC guarda uma cópia do banco em `%APPDATA%\chaveiro-pro\backups_banco`.

O envio de fotos para o **Estúdio de 2 Fotos** continua: pelo QR Code de sempre, ou no aplicativo em
**Mais → Mandar fotos para o PC**.

## Se algo não funcionar

| O que acontece | O que fazer |
| --- | --- |
| A aba **Actions** só mostra "Get started with GitHub Actions" | Falta o arquivo que manda gerar o APK. Faça o passo 7 da parte 1. |
| O erro diz que falta o segredo ASSINATURA | Faça o passo 6 da parte 1. Depois, em **Actions**, abra a execução e clique em **Re-run all jobs**. |
| A bolinha ficou vermelha ❌ | Clique nela, abra a etapa com erro, copie o texto e mande para quem cuida do programa. |
| O celular não acha o PC | Veja se os dois estão no mesmo Wi-Fi (não use a rede de visitantes) e se o Chaveiro Pro está aberto no PC. No Windows: **Firewall → Permitir um aplicativo** → marque o Chaveiro Pro em **Privada**. |
| Aparece "Ler QR de novo" | Alguém clicou em **Desconectar todos os celulares** no PC. Leia o QR Code outra vez. |
| O PC tem duas redes | Na janela **📱 Celular** do PC, troque o endereço e leia o QR Code de novo. |

## Quando mudar o programa do PC

Para levar telas e fotos novas para o celular, com o [Node.js](https://nodejs.org) instalado, dentro da pasta `celular`:

```
npm install
node scripts/copiar-do-pc.mjs
```

Depois apague a pasta `node_modules` e envie tudo de novo para o GitHub (**Add file → Upload files**).
Sai um APK novo, que instala por cima do antigo sem perder nada.

Guarde bem a pasta `programa do chaveiro\assinatura-do-celular` (faça uma cópia em um pendrive).
Sem ela, o celular não aceita a versão nova por cima da antiga.
