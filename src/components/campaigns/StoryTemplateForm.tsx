import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Link, MessageSquare } from "lucide-react";

interface StoryTemplateFormProps {
  replyText: string;
  onReplyTextChange: (text: string) => void;
  buttonUrl: string;
  onButtonUrlChange: (url: string) => void;
  buttonTitle: string;
}

const StoryTemplateForm = ({
  replyText,
  onReplyTextChange,
  buttonUrl,
  onButtonUrlChange,
  buttonTitle,
}: StoryTemplateFormProps) => {
  const previewText = replyText
    .replace(/\{\{username\}\}/g, '1295265552336920')
    .replace(/\{\{comment_text\}\}/g, 'Link')
    || 'Thanks for replying to my story! Here is your link 🔗';

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-medium text-card-foreground">Story Reply Template</h3>
        </div>

        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium text-card-foreground">Reply Message Text</Label>
            <Textarea
              placeholder="Thanks for replying to my story! Here is your link 🔗"
              className="mt-1 min-h-20"
              value={replyText}
              onChange={(e) => onReplyTextChange(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Use <Badge variant="outline" className="font-mono text-xs mx-1">{'{{username}}'}</Badge> and
              <Badge variant="outline" className="font-mono text-xs mx-1">{'{{comment_text}}'}</Badge> for personalization.
            </p>
          </div>

          <div>
            <Label className="text-sm font-medium text-card-foreground flex items-center gap-2">
              <Link className="w-3 h-3" />
              Button URL (optional)
            </Label>
            <Input
              placeholder="https://example.com/your-link"
              className="mt-1"
              value={buttonUrl}
              onChange={(e) => onButtonUrlChange(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              If provided, a link button will be added to the message.
            </p>
          </div>
        </div>

        {/* Preview */}
        <div className="border-t pt-4">
          <Label className="text-sm font-medium text-card-foreground mb-2 block">Preview</Label>
          <Card className="p-4 bg-muted/50 space-y-3">
            <p className="text-sm text-card-foreground">{previewText}</p>
            {buttonUrl && (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium">
                <Link className="w-3 h-3" />
                {buttonTitle.trim().slice(0, 20) || 'Link'}
              </div>
            )}
          </Card>
        </div>
      </div>
    </Card>
  );
};

export default StoryTemplateForm;
