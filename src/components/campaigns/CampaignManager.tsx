import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import PostSelector from "./PostSelector";
import CommentConditions from "./CommentConditions";
import DMTemplateManager from "./DMTemplateManager";
import StoryTemplateForm from "./StoryTemplateForm";
import { 
  Plus, Instagram, Facebook, Play, Pause, Edit, Trash2, Copy,
  MessageSquare, Users, TrendingUp, Search, Filter, BookImage
} from "lucide-react";

interface Campaign {
  id: string;
  name: string;
  platform: string;
  status: string;
  post_url: string;
  post_id: string;
  template: string;
  campaign_type: string;
  created_at: string;
  updated_at: string;
  connected_account_id?: string;
  messages_count?: number;
  events_count?: number;
  response_rate?: number;
}

const CampaignManager = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => { fetchCampaigns(); }, []);

  const fetchCampaigns = async () => {
    try {
      const { data: campaignsData, error: campaignsError } = await supabase
        .from('campaigns')
        .select('*')
        .order('created_at', { ascending: false });

      if (campaignsError) throw campaignsError;
      if (!campaignsData) { setCampaigns([]); return; }

      const campaignsWithCounts = await Promise.all(
        campaignsData.map(async (campaign) => {
          const { count: messagesCount } = await supabase
            .from('messages').select('*', { count: 'exact', head: true }).eq('campaign_id', campaign.id);
          const { count: eventsCount } = await supabase
            .from('events').select('*', { count: 'exact', head: true }).eq('campaign_id', campaign.id);
          const mc = messagesCount || 0;
          const ec = eventsCount || 0;
          return { ...campaign, messages_count: mc, events_count: ec, response_rate: ec > 0 ? Math.round((mc / ec) * 100) : 0 };
        })
      );
      setCampaigns(campaignsWithCounts);
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      toast({ title: "Error", description: "Failed to load campaigns", variant: "destructive" });
    } finally { setLoading(false); }
  };

  const filteredCampaigns = campaigns.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()));

  const toggleCampaignStatus = async (id: string, status: string) => {
    const newStatus = status === 'active' ? 'paused' : 'active';
    const { error } = await supabase.from('campaigns').update({ status: newStatus }).eq('id', id);
    if (!error) {
      setCampaigns(campaigns.map(c => c.id === id ? { ...c, status: newStatus } : c));
      toast({ title: "Success", description: `Campaign ${newStatus}` });
    }
  };

  const deleteCampaign = async (id: string) => {
    if (!confirm('Delete this campaign?')) return;
    const { error } = await supabase.from('campaigns').delete().eq('id', id);
    if (!error) {
      setCampaigns(campaigns.filter(c => c.id !== id));
      toast({ title: "Success", description: "Campaign deleted" });
    }
  };

  const cloneCampaign = async (campaign: Campaign) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { data: newCampaign, error } = await supabase.from('campaigns')
        .insert({ name: `${campaign.name} (Copy)`, platform: campaign.platform, post_url: campaign.post_url, post_id: campaign.post_id, template: campaign.template, campaign_type: campaign.campaign_type, user_id: user.id, status: 'paused' })
        .select().single();
      if (error) throw error;
      const { data: rules } = await supabase.from('automation_rules').select('*').eq('campaign_id', campaign.id);
      if (rules?.length) {
        await supabase.from('automation_rules').insert(rules.map(r => ({
          campaign_id: newCampaign.id, trigger_comment: r.trigger_comment, dm_template: r.dm_template,
          check_follow_status: r.check_follow_status, is_active: r.is_active, reply_template: r.reply_template,
          button_url: r.button_url, reply_text: r.reply_text
        })));
      }
      fetchCampaigns();
      toast({ title: "Success", description: "Campaign cloned" });
    } catch { toast({ title: "Error", description: "Failed to clone", variant: "destructive" }); }
  };

  const getCampaignTypeIcon = (type: string) => {
    if (type === 'story') return <BookImage className="w-4 h-4 text-primary" />;
    return null;
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-card-foreground">Campaign Manager</h1>
          <p className="text-muted-foreground">Create and manage your auto-DM campaigns</p>
        </div>
        <Button variant="hero" size="lg" onClick={() => { setEditingCampaign(null); setIsCreateDialogOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />Create Campaign
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input placeholder="Search campaigns..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
          </div>
          <Select>
            <SelectTrigger className="w-40">
              <Filter className="w-4 h-4 mr-2" /><SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      <div className="grid gap-6">
        {filteredCampaigns.map((campaign) => (
          <Card key={campaign.id} className="p-6 hover:shadow-elegant transition-all duration-300">
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  {campaign.platform === "instagram" ? <Instagram className="w-5 h-5 text-primary" /> : <Facebook className="w-5 h-5 text-primary" />}
                  {getCampaignTypeIcon(campaign.campaign_type)}
                  <h3 className="text-lg font-semibold text-card-foreground">{campaign.name}</h3>
                  <Badge variant={campaign.status === "active" ? "default" : "secondary"}>{campaign.status}</Badge>
                  <Badge variant="outline" className="text-xs capitalize">{campaign.campaign_type || 'post'}</Badge>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground"><strong>{campaign.campaign_type === 'story' ? 'Story ID:' : 'Post URL:'}</strong> {campaign.campaign_type === 'story' ? campaign.post_id : campaign.post_url}</p>
                  <p className="text-sm text-muted-foreground"><strong>Template:</strong> {campaign.template}</p>
                  <p className="text-sm text-muted-foreground"><strong>Created:</strong> {new Date(campaign.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="lg:w-80">
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="text-center">
                    <MessageSquare className="w-4 h-4 text-primary mx-auto mb-1" />
                    <p className="text-xl font-bold text-card-foreground">{campaign.messages_count || 0}</p>
                    <p className="text-xs text-muted-foreground">Messages</p>
                  </div>
                  <div className="text-center">
                    <TrendingUp className="w-4 h-4 text-accent mx-auto mb-1" />
                    <p className="text-xl font-bold text-card-foreground">{campaign.response_rate || 0}%</p>
                    <p className="text-xs text-muted-foreground">Response</p>
                  </div>
                  <div className="text-center">
                    <Users className="w-4 h-4 text-success mx-auto mb-1" />
                    <p className="text-xl font-bold text-card-foreground">{Math.floor((campaign.messages_count || 0) * 0.15)}</p>
                    <p className="text-xs text-muted-foreground">Leads</p>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => toggleCampaignStatus(campaign.id, campaign.status)}>
                    {campaign.status === "active" ? <><Pause className="w-3 h-3 mr-1" />Pause</> : <><Play className="w-3 h-3 mr-1" />Start</>}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { setEditingCampaign(campaign); setIsCreateDialogOpen(true); }}>
                    <Edit className="w-3 h-3 mr-1" />Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => cloneCampaign(campaign)}>
                    <Copy className="w-3 h-3 mr-1" />Clone
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => deleteCampaign(campaign.id)}>
                    <Trash2 className="w-3 h-3 mr-1" />Delete
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {filteredCampaigns.length === 0 && (
        <Card className="p-12 text-center">
          <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-card-foreground mb-2">No campaigns found</h3>
          <p className="text-muted-foreground mb-4">{searchTerm ? "Try adjusting your search" : "Create your first campaign"}</p>
          <Button variant="hero" onClick={() => { setEditingCampaign(null); setIsCreateDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />Create Campaign
          </Button>
        </Card>
      )}

      <Dialog open={isCreateDialogOpen} onOpenChange={() => { setIsCreateDialogOpen(false); setEditingCampaign(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingCampaign ? 'Edit Campaign' : 'Create New Campaign'}</DialogTitle>
          </DialogHeader>
          <CreateCampaignForm 
            onClose={() => { setIsCreateDialogOpen(false); setEditingCampaign(null); }} 
            editingCampaign={editingCampaign}
            onSuccess={fetchCampaigns}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ── Create/Edit Form ─────────────────────────────────────────────────

const CreateCampaignForm = ({ onClose, editingCampaign, onSuccess }: { 
  onClose: () => void; editingCampaign?: Campaign | null; onSuccess?: () => void;
}) => {
  const [campaignType, setCampaignType] = useState<'post' | 'reel' | 'story'>(
    (editingCampaign?.campaign_type as any) || 'post'
  );
  const [formData, setFormData] = useState({ name: editingCampaign?.name || "", connected_account_id: "" });
  const [selectedPost, setSelectedPost] = useState<{ post_id: string; post_url: string; platform: string; connected_account_id: string } | null>(
    editingCampaign ? { post_id: editingCampaign.post_id, post_url: editingCampaign.post_url, platform: editingCampaign.platform, connected_account_id: editingCampaign.connected_account_id || "" } : null
  );
  const [storyId, setStoryId] = useState(editingCampaign?.campaign_type === 'story' ? editingCampaign.post_id : "");
  const [commentConditions, setCommentConditions] = useState({ type: 'any' as 'any' | 'keywords', keywords: [] as string[], checkFollowStatus: true });
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [customTemplate, setCustomTemplate] = useState(editingCampaign?.template || "");
  const [storyReplyText, setStoryReplyText] = useState("");
  const [storyButtonUrl, setStoryButtonUrl] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [connectedAccountId, setConnectedAccountId] = useState(editingCampaign?.connected_account_id || "");
  const [accounts, setAccounts] = useState<{ id: string; platform: string; account_name: string }[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    fetchAccounts();
    if (editingCampaign) {
      loadAutomationRules(editingCampaign.id);
    }
  }, [editingCampaign]);

  const fetchAccounts = async () => {
    const { data } = await supabase.from('connected_accounts').select('id, platform, account_name').eq('is_active', true);
    setAccounts(data || []);
  };

  const loadAutomationRules = async (campaignId: string) => {
    const { data } = await supabase.from('automation_rules').select('*').eq('campaign_id', campaignId).single();
    if (data) {
      const keywords = data.trigger_comment ? data.trigger_comment.split(',').filter(Boolean) : [];
      setCommentConditions({ type: keywords.length > 0 ? 'keywords' : 'any', keywords, checkFollowStatus: data.check_follow_status });
      setCustomTemplate(data.dm_template || editingCampaign?.template || "");
      setStoryReplyText(data.reply_text || data.dm_template || "");
      setStoryButtonUrl(data.button_url || "");
    }
  };

  const isStory = campaignType === 'story';
  const totalSteps = isStory ? 4 : 4;

  const getStepLabel = (step: number) => {
    if (isStory) {
      return ['Type & Name', 'Story ID', 'Trigger Words', 'Reply Template'][step - 1];
    }
    return ['Type & Name', 'Select Post', 'Conditions', 'DM Template'][step - 1];
  };

  const canProceed = (step: number) => {
    switch (step) {
      case 2: return formData.name.trim() !== "";
      case 3: return isStory ? (storyId.trim() !== "" && connectedAccountId !== "") : selectedPost !== null;
      case 4: return isStory ? true : (commentConditions.type === 'any' || commentConditions.keywords.length > 0);
      default: return true;
    }
  };

  const handleSubmit = async () => {
    const template = isStory ? (storyReplyText || 'Thanks for replying!') : (customTemplate || selectedTemplate);
    if (!isStory && !template.trim()) {
      toast({ title: "Error", description: "Please provide a DM template", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const campaignData = {
        name: formData.name,
        platform: isStory ? 'instagram' : (selectedPost?.platform || 'instagram'),
        post_url: isStory ? `story://${storyId}` : (selectedPost?.post_url || ''),
        post_id: isStory ? storyId : (selectedPost?.post_id || ''),
        template: isStory ? (storyReplyText || 'Thanks for replying!') : template,
        campaign_type: campaignType,
        connected_account_id: isStory ? connectedAccountId : (selectedPost?.connected_account_id || null),
      };

      if (editingCampaign) {
        const { error } = await supabase.from('campaigns').update({ ...campaignData, updated_at: new Date().toISOString() }).eq('id', editingCampaign.id);
        if (error) throw error;

        await supabase.from('automation_rules').update({
          trigger_comment: commentConditions.type === 'any' ? '' : commentConditions.keywords.join(','),
          dm_template: isStory ? (storyReplyText || 'Thanks for replying!') : template,
          check_follow_status: commentConditions.checkFollowStatus,
          button_url: storyButtonUrl.trim() || null,
          reply_text: isStory ? storyReplyText : null,
          updated_at: new Date().toISOString()
        }).eq('campaign_id', editingCampaign.id);

        toast({ title: "Success", description: "Campaign updated" });
      } else {
        const { data: campaign, error } = await supabase.from('campaigns')
          .insert({ ...campaignData, user_id: user.id, status: 'active' }).select().single();
        if (error) throw error;

        await supabase.from('automation_rules').insert({
          campaign_id: campaign.id,
          trigger_comment: commentConditions.type === 'any' ? '' : commentConditions.keywords.join(','),
          dm_template: isStory ? (storyReplyText || 'Thanks for replying!') : template,
          check_follow_status: commentConditions.checkFollowStatus,
          is_active: true,
          button_url: storyButtonUrl.trim() || null,
          reply_text: isStory ? storyReplyText : null,
        });

        toast({ title: "Success", description: "Campaign created" });
      }
      
      onClose();
      onSuccess?.();
    } catch (error) {
      console.error('Error saving campaign:', error);
      toast({ title: "Error", description: `Failed to ${editingCampaign ? 'update' : 'create'} campaign`, variant: "destructive" });
    } finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      {/* Progress Steps */}
      <div className="flex items-center justify-between mb-6">
        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step) => (
          <div key={step} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
              step <= currentStep ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
            }`}>{step}</div>
            {step < totalSteps && <div className={`w-12 h-0.5 mx-1 transition-colors ${step < currentStep ? 'bg-primary' : 'bg-muted'}`} />}
          </div>
        ))}
      </div>

      {/* Step 1: Campaign Type & Name */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-card-foreground">Campaign Type & Name</h3>
            <p className="text-sm text-muted-foreground">Choose your campaign type and give it a name</p>
          </div>
          <div>
            <Label className="text-sm font-medium text-card-foreground mb-2 block">Campaign Type</Label>
            <RadioGroup value={campaignType} onValueChange={(v) => setCampaignType(v as any)} className="grid grid-cols-3 gap-3">
              {[
                { value: 'post', label: 'Post', desc: 'Comment on posts' },
                { value: 'reel', label: 'Reel', desc: 'Comment on reels' },
                { value: 'story', label: 'Story', desc: 'Story replies' },
              ].map((opt) => (
                <Label key={opt.value} htmlFor={opt.value}
                  className={`flex flex-col items-center gap-1 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    campaignType === opt.value ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/30'
                  }`}>
                  <RadioGroupItem value={opt.value} id={opt.value} className="sr-only" />
                  {opt.value === 'story' ? <BookImage className="w-5 h-5" /> : opt.value === 'reel' ? <Instagram className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                  <span className="text-sm font-medium">{opt.label}</span>
                  <span className="text-xs text-muted-foreground">{opt.desc}</span>
                </Label>
              ))}
            </RadioGroup>
          </div>
          <div>
            <Label className="text-sm font-medium text-card-foreground">Campaign Name</Label>
            <Input placeholder="Enter campaign name..." className="mt-1" value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
          </div>
        </div>
      )}

      {/* Step 2: Post/Story Selection */}
      {currentStep === 2 && !isStory && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-card-foreground">Select Post</h3>
            <p className="text-sm text-muted-foreground">Choose which post to monitor for comments</p>
          </div>
          <PostSelector onPostSelect={setSelectedPost} selectedPost={selectedPost} />
        </div>
      )}

      {currentStep === 2 && isStory && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-card-foreground">Story Details</h3>
            <p className="text-sm text-muted-foreground">Enter the Story ID and select your Instagram account</p>
          </div>
          <Card className="p-6 space-y-4">
            <div>
              <Label className="text-sm font-medium text-card-foreground">Connected Instagram Account</Label>
              <Select value={connectedAccountId} onValueChange={setConnectedAccountId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select account" /></SelectTrigger>
                <SelectContent>
                  {accounts.filter(a => a.platform === 'instagram').map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.account_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium text-card-foreground">Story ID</Label>
              <Input placeholder="e.g. 17991964721870592" className="mt-1" value={storyId}
                onChange={(e) => setStoryId(e.target.value)} />
              <p className="text-xs text-muted-foreground mt-1">
                The Story ID from the webhook payload (reply_to.story.id)
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* Step 3: Conditions/Trigger */}
      {currentStep === 3 && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-card-foreground">
              {isStory ? 'Trigger Keywords' : 'Comment Conditions'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {isStory ? 'Define which story reply keywords should trigger your auto-reply' : 'Define which comments should trigger your DM'}
            </p>
          </div>
          <CommentConditions conditions={commentConditions} onChange={setCommentConditions} />
        </div>
      )}

      {/* Step 4: Template */}
      {currentStep === 4 && !isStory && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-card-foreground">DM Template</h3>
            <p className="text-sm text-muted-foreground">Choose or create the message to send</p>
          </div>
          <DMTemplateManager selectedTemplate={selectedTemplate}
            onTemplateSelect={(id, content) => { setSelectedTemplate(id); setCustomTemplate(content); }}
            customTemplate={customTemplate} onCustomTemplateChange={setCustomTemplate} />
          <div>
            <Label className="text-sm font-medium text-card-foreground">Button URL (optional)</Label>
            <Input
              type="url"
              placeholder="https://example.com/your-link"
              className="mt-1"
              value={storyButtonUrl}
              onChange={(event) => setStoryButtonUrl(event.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Adds a link button named after this campaign. Without a URL, the DM is sent as plain text.
            </p>
          </div>
        </div>
      )}

      {currentStep === 4 && isStory && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-lg font-semibold text-card-foreground">Story Reply Template</h3>
            <p className="text-sm text-muted-foreground">Configure the automated reply with optional button link</p>
          </div>
          <StoryTemplateForm replyText={storyReplyText} onReplyTextChange={setStoryReplyText}
            buttonUrl={storyButtonUrl} onButtonUrlChange={setStoryButtonUrl}
            buttonTitle={formData.name} />
        </div>
      )}

      {/* Navigation */}
      <div className="flex gap-3 pt-6 border-t">
        {currentStep > 1 && (
          <Button variant="outline" onClick={() => setCurrentStep(currentStep - 1)} disabled={loading}>Previous</Button>
        )}
        <div className="flex-1" />
        {currentStep < totalSteps ? (
          <Button variant="hero" onClick={() => setCurrentStep(currentStep + 1)} disabled={!canProceed(currentStep + 1)}>Next</Button>
        ) : (
          <Button variant="hero" onClick={handleSubmit} disabled={loading}>
            {loading ? (editingCampaign ? "Updating..." : "Creating...") : (editingCampaign ? "Update Campaign" : "Create Campaign")}
          </Button>
        )}
        <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
      </div>
    </div>
  );
};

export default CampaignManager;
