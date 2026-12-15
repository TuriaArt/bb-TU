import { MarkdownPreview } from "../../ui/markdown-preview.js";

export function TimelineReasoningDetail({
  text,
  streaming,
}: {
  text: string;
  streaming: boolean;
}) {
  return (
    <div className="max-h-80 overflow-auto ms-1.5 rounded-r-lg border-l-2 border-primary/35 bg-surface-recessed/35 py-2 pl-3.5 pr-3">
      <MarkdownPreview
        className="text-muted-foreground"
        content={text}
        imagePolicy="alt-text"
        incrementalBlocks={streaming}
        wideBlockLayout="contained"
      />
    </div>
  );
}
