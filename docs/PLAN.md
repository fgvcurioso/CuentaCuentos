# Plan

Agreed with Fidel on 30 December 2026. Start here in a new chat.

## The idea

A bookshelf of animated, spoken picture stories. First Fidel makes them and the family watches. Then the kids change them.
In the end the kids make their own, with their own characters and voices. No story is special: Teseo is only the first book.
Keep the app very simple.

The drawing style and the way pages pass are approved. Do not change them.

## Decisions

- **Languages:** every story exists in English, Spanish and French, and a button switches at any moment.
- **Storage:** stories live on the device and play without internet. A story travels between devices as a `.cuento` file.
- **Devices:** an Android tablet first, then the phone.
- **Two ways to start a story:** *adapt my text* (2 or 3 pages, which the model turns into a script), and *use my script*
  (the words stay exactly as written; the model adds drawings, movement and translations). Well-known tales come first.
- **Guided, not a chat:** the model reads the text and answers with a proposal already filled in: characters, tone,
  voices, reused and new drawings, and a line per page. Nothing is drawn until it is approved.
  - The app itself asks the fixed settings (language, pages, voices, age) and remembers them.
  - The model asks at most three questions, only about that story, each with a suggested answer.
- **Models:** the app talks to a small generator interface. Claude comes first, local models later.
  The model writes a book, `readBook` checks it, and the problems go back to the model.
- **The API key** stays in the device's secure storage, never in this public repo. Publishing the app would need a server.
- **Drawings:** one shared collection. A story reuses what fits and adds what is missing. A "fix this" button takes a comment.
- **Voices:** synthetic by default. Any line can be replaced by a recording, in one language or in all.
  Recordings stay on the device. Sharing a story leaves them out; including them must be a parent's choice (not built yet).
- **Kids:** at first they only watch.

## Order

1. **Shelf** with saved stories, and Teseo in three languages. *Done, tried on the tablet.*
2. **Record a voice** on any line. *Built.* The first use: a child's roar for the wolf, or the Minotaur's "¡Muuuuu!".
3. **Text to story** with Claude. The first one: *Caperucita Roja*.
4. **Customize characters:** copy and recolor; swap hair, clothes and objects; ask the model for a new piece.
   Also a character based on a photo of one of the kids: a drawn puppet in the style of the others, never the photo itself.
   The photo is used once, with a parent's approval, and is not kept.
5. **Kids create** with help from the model, by tapping and talking.
6. **Local models, and export to a video file.**

## Kept ready for later

- Named colors in drawings and `Element.colors`, and one skeleton for people (`library/skeletons/person.json`): for step 4.
- For video: the page timeline does not depend on the language or on real time, and the stage is 16:9. Still to do:
  save the synthetic voice as audio files, and drive `LoopClocks` from the story clock.
