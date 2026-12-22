# Restaurant POS college presentation

Editable 16:9 English-language PowerPoint deck with exactly 15 slides. Text, cards, connectors, and diagrams are native PowerPoint shapes.

## Files
- `Restaurant_POS_College_Project_Presentation.pptx` — final presentation.
- `generate_presentation.ps1` — source generator.
- `slides-content-en.ps1` — English slide content source.
- `architecture-diagram.mmd` — editable Mermaid architecture source.
- `PROJECT_NOTES.md` — source inspection notes and verified feature inventory.
- `assets/README.md` — screenshot availability note; no fake screenshots are included.

## Regenerate on Windows PowerShell
From the workspace root, run:

```powershell
Get-Content -Raw -Encoding UTF8 .\presentation-output\generate_presentation.ps1 | Invoke-Expression
```

The generator writes only into `presentation-output/`.
