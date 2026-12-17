// The sample battle: tap a portrait and the other drains to grey, as in the app.
// Then the next pair and the next question arrive.
(() => {
  const arena = document.querySelector("[data-arena]");
  if (!arena) return;

  const pairs = [
    [
      { name: "Riya", age: 22, src: "img/w-left.jpg", w: 832, h: 1080, alt: "Riya, 22, in an emerald silk sari on a rooftop at night." },
      { name: "Elena", age: 24, src: "img/w-right.jpg", w: 832, h: 1080, alt: "Elena, 24, chin on her hand, in a dim green bar." },
    ],
    [
      { name: "Luca", age: 23, src: "img/m-left.jpg", w: 832, h: 1080, alt: "Luca, 23, a hand pushed through his hair, in shadow." },
      { name: "Malik", age: 25, src: "img/m-right.jpg", w: 832, h: 1080, alt: "Malik, 25, resting his cheek on his hand, in a grey knit sweater." },
    ],
  ];
  const prompts = [
    "Whose vibe wins?", "Main character energy?", "Who gets the aux?",
    "Who has the better style?", "Better travel buddy?", "Who has the aura?",
  ];

  const portraits = [...arena.querySelectorAll(".portrait")];
  const prompt = arena.querySelector("[data-prompt]");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let pair = 0;
  let question = 0;
  let busy = false;

  // Warm the next photos so the swap never shows an empty frame.
  pairs.flat().forEach(({ src }) => { const img = new Image(); img.src = src; });

  const show = (index) => {
    pairs[index].forEach((person, side) => {
      const button = portraits[side];
      const img = button.querySelector("img");
      img.src = person.src;
      img.width = person.w;
      img.height = person.h;
      img.alt = person.alt;
      button.querySelector(".name").textContent = person.name;
      button.querySelector(".age").textContent = person.age;
      button.setAttribute("aria-label", `Vote for ${person.name}`);
    });
  };

  const vote = (side) => {
    if (busy) return;
    busy = true;
    arena.dataset.voted = String(side);
    portraits.forEach((button, i) => button.setAttribute("aria-pressed", String(i === side)));
    const wait = still.matches ? 700 : 1300;
    setTimeout(() => {
      arena.classList.add("is-leaving");
      setTimeout(() => {
        pair = (pair + 1) % pairs.length;
        question = (question + 1) % prompts.length;
        show(pair);
        prompt.textContent = prompts[question];
        delete arena.dataset.voted;
        portraits.forEach((button) => button.removeAttribute("aria-pressed"));
        arena.classList.remove("is-leaving");
        busy = false;
      }, still.matches ? 0 : 380);
    }, wait);
  };

  portraits.forEach((button, side) => button.addEventListener("click", () => vote(side)));
})();
