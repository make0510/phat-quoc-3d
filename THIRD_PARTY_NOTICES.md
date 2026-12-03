# Third-party notices

The team created the voxel layouts, temple buildings, avatar clothing and animation, interface artwork and lotus icon for this game.

## Public sample avatar and location sound

The public edition uses a fictional procedural head and materials. No personal photos, fitted facial geometry, expression captures or photographic face atlases are distributed. The hand geometry derives from MakeHuman's CC0 mesh, with a custom grip pose.

Vehicle and garden recordings come from the connected HeyGen sound library; the owner confirmed publication permission on 2026-12-03. That confirmation is not an independent review of the owner's historical subscription or library-specific contract. The wooden fish is a CC0 mokugyo recording by jonopodmore. See [asset rights](docs/ASSET-RIGHTS.md).

## Museum sculptures

- **Main sanctuary**. *Seated Buddha*, Japan, Heian period, 1100s, gilded wood. Gift of Takako Setsu and her husband, Iwao, in memory of her father-in-law, Inosuke Setsu, and his long friendship with Sherman E. Lee. The Cleveland Museum of Art, 1973.85. The game uses the museum's CC0 scans of the figure, mandorla and lotus pedestal. The game edition reduces mesh and texture resolution, lowers the pedestal and adapts the materials to the sanctuary lighting. [Museum record](https://www.clevelandart.org/art/1973.85) · [Museum's source model and CC0 dedication](https://sketchfab.com/3d-models/197385-seated-buddha-d86bda08fa92458397596d2a42b30f46)
- **Dharma hall**. *Seated Buddha*, Siam, date unknown, gilt bronze. The Minneapolis Institute of Art released the scan under CC0. The game edition simplifies the geometry, converts the materials, centers the model on its base and packages the textures for offline use. [Museum scan and license](https://zenodo.org/records/10337923) · [Museum collection](https://collections.artsmia.org/art/12487/seated-buddha-siam)

The following open-source fonts are redistributed unmodified:

- **Be Vietnam Pro** — authors credited in [OFL-BeVietnamPro.txt](client/public/fonts/OFL-BeVietnamPro.txt). Source: https://github.com/google/fonts/tree/main/ofl/bevietnampro. SIL Open Font License 1.1.
- **Lora** — authors credited in [OFL-Lora.txt](client/public/fonts/OFL-Lora.txt). Source: https://github.com/google/fonts/tree/main/ofl/lora. SIL Open Font License 1.1.

Font files were downloaded from the Google Fonts CSS API on 2026-11-09 and are served locally. Package dependency licenses are retained in `node_modules`; exact versions are recorded in `pnpm-lock.yaml`. The native PostgreSQL distribution and its licenses are provided by `embedded-postgres` and its platform package.

## Audio

Vietnamese male/female prayer recordings and four sound-effect source samples were generated through the user's connected ElevenLabs account on 2026-11-09. Processing and intended uses are documented in [docs/AUDIO.md](docs/AUDIO.md). These are AI-generated service outputs, not recordings taken from Minecraft. UI tones and movement accents are synthesized by project code. No open-source license is asserted for the ElevenLabs outputs; distribution rights follow the account's applicable service terms and plan.

The two Pháp Cú verse recordings were regenerated with the ElevenLabs library voice Mai and Eleven v4 on 2026-12-03 at the owner's request. They replace the macOS system-voice recordings, which are not distributed here.
