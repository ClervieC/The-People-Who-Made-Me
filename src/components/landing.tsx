"use client";
import Image from "next/image";
import logo from "@/assets/logo.webp";
import { LanguageSwitch, useLanguage } from "./language";
import { ReturnForm } from "./participant/return-form";
import { Balloons, Polaroid, Postmark, Stamp } from "./scrapbook";

export function Landing({ deadline }: { deadline: { en: string; fr: string } }) {
  const { lang, L } = useLanguage();
  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <header className="flex items-start justify-between pt-4"><Image src={logo} alt={L("Clervie smiling, in a collage with confetti and the words “30 ans”", "Clervie, tout sourire, dans un collage avec des confettis et « 30 ans »")} sizes="(min-width: 640px) 15rem, 12rem" preload className="-ml-3 w-48 sm:w-60" /><LanguageSwitch /></header>
      <main>
        <section className="grid items-center gap-12 pt-4 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <h1 className="text-[clamp(3rem,8vw,4.75rem)] leading-[0.98]">The People<br />Who <em className="not-italic text-raspberry">Made</em> Me</h1>
            <p className="mt-6 max-w-md text-xl leading-snug text-slate">{L("A collection of memories, stories & little pieces of life.", "Une collection de souvenirs, d’histoires et de petits morceaux de vie.")}</p>
            <p className="mt-6 max-w-lg">{L(
              "For my 30th birthday, I’m making a real book, printed on paper, filled by the people I’ve loved, laughed with, worked with and travelled with.",
              "Pour mes 30 ans, je fabrique un vrai livre, en papier, rempli par les personnes que j’ai aimées, avec qui j’ai ri, travaillé et voyagé.")}</p>
            <p className="hand mt-8 -rotate-1 text-balance">{L("Were you invited? Your email is all you need.", "Tu as reçu une invitation ? Ton e-mail suffit.")}</p>
            <div className="mt-6"><ReturnForm /></div>
          </div>
          <div className="relative mx-auto h-[29rem] w-full max-w-[31rem] sm:h-[34rem]">
            <Balloons className="absolute -top-14 left-[32%] w-[38%] lg:-top-52" />
            <Polaroid scene="hills" caption={L("the long way round", "le grand détour")} className="settle absolute left-0 top-4 w-[52%] -rotate-6" />
            <Polaroid scene="sea" caption={L("that one summer", "cet été-là")} className="settle tape absolute right-0 top-0 w-[50%] rotate-3 [animation-delay:120ms]" />
            <Polaroid scene="table" caption={L("one more slice", "encore une part")} className="settle absolute bottom-0 left-[8%] w-[46%] rotate-2 [animation-delay:240ms]" />
            <div className="settle sheet absolute bottom-6 right-0 w-[47%] rotate-[-4deg] p-4 [animation-delay:360ms]">
              <div className="flex items-start justify-between"><Postmark className="w-[58%]" /><Stamp className="w-[27%]" /></div>
              <p className="hand mt-3 border-t border-sky pt-2 max-sm:text-lg max-sm:leading-tight">{L("Wish you were in this book", "Il ne manque que toi dans ce livre")}</p>
            </div>
          </div>
        </section>

        <section className="sheet mt-20">
          <div className="airmail h-3" aria-hidden="true" />
          <div className="grid gap-10 p-6 sm:p-12 md:grid-cols-2 md:divide-x md:divide-sky">
            <div className="md:pr-10">
              <h2 className="text-4xl">{L("How to take part", "Comment participer")}</h2>
              <p className="mt-4">{L(
                "Open the link in your invitation the first time, then just use your email. Tell a story, leave a message, add a few photographs, or send a letter by post. In French, in English, or a bit of both.",
                "La première fois, ouvre le lien de ton invitation. Ensuite, ton e-mail suffit. Raconte une histoire, laisse un message, ajoute quelques photos ou envoie une lettre par la poste. En français, en anglais ou un peu des deux.")}</p>
              <p className="mt-4">{L("Your words are saved as you write, and you can change them until ", "Tes mots s’enregistrent au fil de l’écriture et tu peux les modifier jusqu’au ")}<strong>{deadline[lang]}</strong>.</p>
            </div>
            <div>
              <h2 className="text-4xl">{L("No peeking", "Interdit de regarder")}</h2>
              <p className="mt-4">{L(
                "You know what the book is for. What you write stays a surprise: I’ve promised not to look, and my side of the site shows me nothing until the reveal date.",
                "Tu sais à quoi sert ce livre. Ce que tu y écris reste une surprise : j’ai promis de ne pas regarder, et mon espace sur le site ne me montre rien avant la date de découverte.")}</p>
              <p className="hand mt-5">{L("I want to discover it all at once.", "Je veux tout découvrir d’un seul coup.")}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
