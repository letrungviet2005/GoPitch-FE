import React from "react";

/**
 * Render nội dung tin nhắn chatbot an toàn:
 * - Loại bỏ ký tự Markdown thô (##, ```, __, backtick) và thẻ HTML.
 * - Hỗ trợ in đậm thực sự (**text** -> <strong>) bằng React elements (không dangerouslySetInnerHTML).
 * - Hỗ trợ xuống dòng và gạch đầu dòng gọn gàng.
 */
function renderInlineBold(line: string, keyPrefix: string): React.ReactNode[] {
  const cleaned = line
    .replace(/```[a-zA-Z]*\s*/g, "")
    .replace(/`/g, "")
    .replace(/^#{1,6}\s*/, "")
    .replace(/__(.*?)__/g, "**$1**")
    .replace(/<[^>]+>/g, "");

  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-${idx}`}>{part.replace(/\*\*/g, "")}</React.Fragment>;
  });
}

export const FormattedChatMessage: React.FC<{ text: string }> = ({ text }) => {
  const lines = (text || "").split(/\r?\n/);

  return (
    <div className="space-y-1.5 break-words">
      {lines.map((raw, i) => {
        const trimmed = raw.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bulletMatch = trimmed.match(/^(?:[-•*])\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">{renderInlineBold(bulletMatch[1], `b-${i}`)}</p>
            </div>
          );
        }
        return (
          <p key={i} className="leading-relaxed">
            {renderInlineBold(trimmed, `p-${i}`)}
          </p>
        );
      })}
    </div>
  );
};

export default FormattedChatMessage;
