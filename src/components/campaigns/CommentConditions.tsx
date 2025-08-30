import { useState } from "react";
import { Card } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { X, Plus } from "lucide-react";

interface CommentConditionsProps {
  conditions: {
    type: 'any' | 'keywords';
    keywords: string[];
    checkFollowStatus: boolean;
  };
  onChange: (conditions: {
    type: 'any' | 'keywords';
    keywords: string[];
    checkFollowStatus: boolean;
  }) => void;
}

const CommentConditions = ({ conditions, onChange }: CommentConditionsProps) => {
  const [keywordInput, setKeywordInput] = useState("");

  const handleTypeChange = (type: 'any' | 'keywords') => {
    onChange({
      ...conditions,
      type,
      keywords: type === 'any' ? [] : conditions.keywords
    });
  };

  const addKeyword = () => {
    if (!keywordInput.trim()) return;
    
    const keywords = keywordInput
      .split(',')
      .map(k => k.trim().toLowerCase())
      .filter(k => k && !conditions.keywords.includes(k));
    
    if (keywords.length > 0) {
      onChange({
        ...conditions,
        keywords: [...conditions.keywords, ...keywords]
      });
    }
    setKeywordInput("");
  };

  const removeKeyword = (keyword: string) => {
    onChange({
      ...conditions,
      keywords: conditions.keywords.filter(k => k !== keyword)
    });
  };

  const handleFollowStatusChange = (checked: boolean) => {
    onChange({
      ...conditions,
      checkFollowStatus: checked
    });
  };

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <h3 className="text-sm font-medium text-card-foreground mb-3">Comment Monitoring</h3>
          <RadioGroup value={conditions.type} onValueChange={handleTypeChange}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="any" id="any-comment" />
              <Label htmlFor="any-comment" className="text-sm">
                Monitor any comment on this post
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="keywords" id="keyword-based" />
              <Label htmlFor="keyword-based" className="text-sm">
                Only monitor comments containing specific keywords
              </Label>
            </div>
          </RadioGroup>
        </div>

        {conditions.type === 'keywords' && (
          <div className="space-y-3">
            <div>
              <Label className="text-sm font-medium text-card-foreground">Keywords</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  placeholder="Enter keywords separated by commas..."
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addKeyword()}
                />
                <Button onClick={addKeyword} disabled={!keywordInput.trim()}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Enter multiple keywords separated by commas. Case insensitive.
              </p>
            </div>

            {conditions.keywords.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-card-foreground">Active Keywords</Label>
                <div className="flex flex-wrap gap-2">
                  {conditions.keywords.map((keyword) => (
                    <Badge key={keyword} variant="secondary" className="flex items-center gap-1">
                      {keyword}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto p-0 hover:bg-transparent"
                        onClick={() => removeKeyword(keyword)}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="border-t pt-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium text-card-foreground">
                Check Follow Status
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                Only send DMs to users who follow your account
              </p>
            </div>
            <Switch
              checked={conditions.checkFollowStatus}
              onCheckedChange={handleFollowStatusChange}
            />
          </div>
        </div>
      </div>
    </Card>
  );
};

export default CommentConditions;