import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, MessageSquare, Eye } from "lucide-react";

interface DMTemplate {
  id: string;
  name: string;
  content: string;
  variables: string[];
  created_at: string;
}

interface DMTemplateManagerProps {
  selectedTemplate: string;
  onTemplateSelect: (templateId: string, content: string) => void;
  customTemplate: string;
  onCustomTemplateChange: (content: string) => void;
}

const DMTemplateManager = ({ 
  selectedTemplate, 
  onTemplateSelect, 
  customTemplate, 
  onCustomTemplateChange 
}: DMTemplateManagerProps) => {
  const [templates, setTemplates] = useState<DMTemplate[]>([]);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [templateMode, setTemplateMode] = useState<'existing' | 'custom'>('existing');
  const { toast } = useToast();

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      // For now, we'll use hardcoded templates since we don't have a templates table
      // In a real app, you'd fetch from a 'dm_templates' table
      const defaultTemplates: DMTemplate[] = [
        {
          id: '1',
          name: 'Welcome Message',
          content: 'Hey {{username}}! 👋 Thanks for commenting on my post! I noticed you might be interested in {{topic}}. Would you like to learn more?',
          variables: ['username', 'topic'],
          created_at: new Date().toISOString()
        },
        {
          id: '2',
          name: 'Product Inquiry',
          content: 'Hi {{username}}! I saw your comment about {{comment_text}}. I have something that might interest you! Would you like to check it out?',
          variables: ['username', 'comment_text'],
          created_at: new Date().toISOString()
        },
        {
          id: '3',
          name: 'Follow Up',
          content: 'Hello {{username}}! Thanks for engaging with my content. I\'d love to stay connected and share more valuable content with you!',
          variables: ['username'],
          created_at: new Date().toISOString()
        }
      ];
      setTemplates(defaultTemplates);
    } catch (error) {
      console.error('Error fetching templates:', error);
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    if (template) {
      onTemplateSelect(templateId, template.content);
    }
  };

  const getAvailableVariables = () => [
    { name: 'username', description: 'Commenter\'s username' },
    { name: 'comment_text', description: 'The comment content' },
    { name: 'post_content', description: 'Your post content' },
    { name: 'account_name', description: 'Your account name' }
  ];

  const handleInsertVariable = (variableName: string) => {
    const variableTag = `{{${variableName}}}`;
    if (templateMode === 'custom') {
      onCustomTemplateChange(customTemplate + variableTag);
    }
  };

  const previewTemplate = (content: string) => {
    return content
      .replace(/{{username}}/g, '@john_doe')
      .replace(/{{comment_text}}/g, 'Love this post!')
      .replace(/{{post_content}}/g, 'Check out this amazing content...')
      .replace(/{{account_name}}/g, '@your_account');
  };

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-card-foreground">DM Template</h3>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Plus className="w-3 h-3 mr-1" />
                New Template
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create DM Template</DialogTitle>
              </DialogHeader>
              <CreateTemplateForm onClose={() => setIsCreateDialogOpen(false)} />
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium text-card-foreground">Template Source</Label>
            <Select value={templateMode} onValueChange={(value: 'existing' | 'custom') => setTemplateMode(value)}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="existing">Use existing template</SelectItem>
                <SelectItem value="custom">Create custom template</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {templateMode === 'existing' ? (
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium text-card-foreground">Select Template</Label>
                <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Choose a template" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedTemplate && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-card-foreground">Preview</Label>
                  <Card className="p-3 bg-muted/50">
                    <p className="text-sm text-card-foreground">
                      {previewTemplate(templates.find(t => t.id === selectedTemplate)?.content || '')}
                    </p>
                  </Card>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium text-card-foreground">Custom Template</Label>
                <Textarea
                  placeholder="Hey {{username}}! Thanks for your comment..."
                  className="mt-1 min-h-24"
                  value={customTemplate}
                  onChange={(e) => onCustomTemplateChange(e.target.value)}
                />
              </div>

              {customTemplate && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-card-foreground">Preview</Label>
                  <Card className="p-3 bg-muted/50">
                    <p className="text-sm text-card-foreground">
                      {previewTemplate(customTemplate)}
                    </p>
                  </Card>
                </div>
              )}
            </div>
          )}

            <div className="border-t pt-4">
              <Label className="text-sm font-medium text-card-foreground mb-2 block">Available Variables</Label>
              <div className="grid grid-cols-1 gap-2">
                {getAvailableVariables().map((variable) => (
                  <div key={variable.name} className="flex items-center justify-between p-2 rounded-md bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        {`{{${variable.name}}}`}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{variable.description}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => handleInsertVariable(variable.name)}
                    >
                      Insert
                    </Button>
                  </div>
                ))}
              </div>
            </div>
        </div>
      </div>
    </Card>
  );
};

const CreateTemplateForm = ({ onClose }: { onClose: () => void }) => {
  const [formData, setFormData] = useState({
    name: "",
    content: ""
  });
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.content) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    // In a real app, you'd save this to a database
    toast({
      title: "Success",
      description: "Template created successfully",
    });
    
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label className="text-sm font-medium text-card-foreground">Template Name</Label>
        <Input
          placeholder="Enter template name..."
          className="mt-1"
          value={formData.name}
          onChange={(e) => setFormData({...formData, name: e.target.value})}
        />
      </div>
      
      <div>
        <Label className="text-sm font-medium text-card-foreground">Template Content</Label>
        <Textarea
          placeholder="Hey {{username}}! Thanks for your comment..."
          className="mt-1 min-h-32"
          value={formData.content}
          onChange={(e) => setFormData({...formData, content: e.target.value})}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Use variables like {`{{username}}`}, {`{{comment_text}}`}, etc. for personalization
        </p>
      </div>

      <div className="flex gap-3 pt-4">
        <Button type="submit" variant="hero" className="flex-1">
          Create Template
        </Button>
        <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
};

export default DMTemplateManager;