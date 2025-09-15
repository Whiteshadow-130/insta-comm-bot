import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import PostSelector from "./PostSelector";
import CommentConditions from "./CommentConditions";
import DMTemplateManager from "./DMTemplateManager";
import { 
  Plus,
  Instagram,
  Facebook,
  Play,
  Pause,
  Edit,
  Trash2,
  Copy,
  MessageSquare,
  Users,
  TrendingUp,
  Search,
  Filter
} from "lucide-react";

interface Campaign {
  id: string;
  name: string;
  platform: string;
  status: string;
  post_url: string;
  post_id: string;
  template: string;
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

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      // First, get all campaigns
      const { data: campaignsData, error: campaignsError } = await supabase
        .from('campaigns')
        .select('*')
        .order('created_at', { ascending: false });

      if (campaignsError) throw campaignsError;

      if (!campaignsData) {
        setCampaigns([]);
        return;
      }

      // Then get counts for each campaign
      const campaignsWithCounts = await Promise.all(
        campaignsData.map(async (campaign) => {
          // Get messages count
          const { count: messagesCount, error: messagesError } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('campaign_id', campaign.id);

          if (messagesError) {
            console.error(`Error fetching messages count for campaign ${campaign.id}:`, messagesError);
          }

          // Get events count  
          const { count: eventsCount, error: eventsError } = await supabase
            .from('events')
            .select('*', { count: 'exact', head: true })
            .eq('campaign_id', campaign.id);

          if (eventsError) {
            console.error(`Error fetching events count for campaign ${campaign.id}:`, eventsError);
          }

          const messages_count = messagesCount || 0;
          const events_count = eventsCount || 0;
          const response_rate = events_count > 0 ? Math.round((messages_count / events_count) * 100) : 0;

          return {
            ...campaign,
            messages_count,
            events_count,
            response_rate
          };
        })
      );

      setCampaigns(campaignsWithCounts);
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      toast({
        title: "Error",
        description: "Failed to load campaigns",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredCampaigns = campaigns.filter(campaign =>
    campaign.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleCampaignStatus = async (campaignId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'active' ? 'paused' : 'active';
      const { error } = await supabase
        .from('campaigns')
        .update({ status: newStatus })
        .eq('id', campaignId);

      if (error) throw error;

      setCampaigns(campaigns.map(campaign => 
        campaign.id === campaignId 
          ? { ...campaign, status: newStatus }
          : campaign
      ));

      toast({
        title: "Success",
        description: `Campaign ${newStatus === 'active' ? 'activated' : 'paused'}`,
      });
    } catch (error) {
      console.error('Error updating campaign status:', error);
      toast({
        title: "Error",
        description: "Failed to update campaign status",
        variant: "destructive",
      });
    }
  };

  const deleteCampaign = async (campaignId: string) => {
    if (!confirm('Are you sure you want to delete this campaign?')) return;
    
    try {
      const { error } = await supabase
        .from('campaigns')
        .delete()
        .eq('id', campaignId);

      if (error) throw error;

      setCampaigns(campaigns.filter(campaign => campaign.id !== campaignId));
      toast({
        title: "Success",
        description: "Campaign deleted successfully",
      });
    } catch (error) {
      console.error('Error deleting campaign:', error);
      toast({
        title: "Error",
        description: "Failed to delete campaign",
        variant: "destructive",
      });
    }
  };

  const cloneCampaign = async (campaign: Campaign) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data: newCampaign, error: campaignError } = await supabase
        .from('campaigns')
        .insert({
          name: `${campaign.name} (Copy)`,
          platform: campaign.platform,
          post_url: campaign.post_url,
          post_id: campaign.post_id,
          template: campaign.template,
          user_id: user.id,
          status: 'paused'
        })
        .select()
        .single();

      if (campaignError) throw campaignError;

      // Clone automation rules
      const { data: rules } = await supabase
        .from('automation_rules')
        .select('*')
        .eq('campaign_id', campaign.id);

      if (rules && rules.length > 0) {
        const { error: rulesError } = await supabase
          .from('automation_rules')
          .insert(rules.map(rule => ({
            campaign_id: newCampaign.id,
            trigger_comment: rule.trigger_comment,
            dm_template: rule.dm_template,
            check_follow_status: rule.check_follow_status,
            is_active: rule.is_active
          })));

        if (rulesError) throw rulesError;
      }

      fetchCampaigns();
      toast({
        title: "Success",
        description: "Campaign cloned successfully",
      });
    } catch (error) {
      console.error('Error cloning campaign:', error);
      toast({
        title: "Error",
        description: "Failed to clone campaign",
        variant: "destructive",
      });
    }
  };

  const handleEditCampaign = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setIsCreateDialogOpen(true);
  };

  const handleCreateCampaign = () => {
    setEditingCampaign(null);
    setIsCreateDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsCreateDialogOpen(false);
    setEditingCampaign(null);
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-card-foreground">Campaign Manager</h1>
          <p className="text-muted-foreground">Create and manage your auto-DM campaigns</p>
        </div>
        
        <Button 
          variant="hero" 
          size="lg" 
          onClick={handleCreateCampaign}
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Campaign
        </Button>
      </div>

      {/* Search and Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search campaigns..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select>
            <SelectTrigger className="w-40">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Campaigns Grid */}
      <div className="grid gap-6">
        {filteredCampaigns.map((campaign) => (
          <Card key={campaign.id} className="p-6 hover:shadow-elegant transition-all duration-300">
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Campaign Info */}
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  {campaign.platform === "instagram" ? (
                    <Instagram className="w-5 h-5 text-primary" />
                  ) : (
                    <Facebook className="w-5 h-5 text-primary" />
                  )}
                  <h3 className="text-lg font-semibold text-card-foreground">{campaign.name}</h3>
                  <Badge variant={campaign.status === "active" ? "default" : "secondary"}>
                    {campaign.status}
                  </Badge>
                </div>
                
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    <strong>Post URL:</strong> {campaign.post_url}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <strong>Template:</strong> {campaign.template}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <strong>Created:</strong> {new Date(campaign.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Stats */}
              <div className="lg:w-80">
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-primary mb-1">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <p className="text-xl font-bold text-card-foreground">{campaign.messages_count || 0}</p>
                    <p className="text-xs text-muted-foreground">Messages</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-accent mb-1">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <p className="text-xl font-bold text-card-foreground">{campaign.response_rate || 0}%</p>
                    <p className="text-xs text-muted-foreground">Response</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-success mb-1">
                      <Users className="w-4 h-4" />
                    </div>
                    <p className="text-xl font-bold text-card-foreground">{Math.floor((campaign.messages_count || 0) * 0.15)}</p>
                    <p className="text-xs text-muted-foreground">Leads</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 flex-wrap">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => toggleCampaignStatus(campaign.id, campaign.status)}
                  >
                    {campaign.status === "active" ? (
                      <>
                        <Pause className="w-3 h-3 mr-1" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 mr-1" />
                        Start
                      </>
                    )}
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleEditCampaign(campaign)}
                  >
                    <Edit className="w-3 h-3 mr-1" />
                    Edit
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => cloneCampaign(campaign)}
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Clone
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => deleteCampaign(campaign.id)}
                  >
                    <Trash2 className="w-3 h-3 mr-1" />
                    Delete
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
          <p className="text-muted-foreground mb-4">
            {searchTerm ? "Try adjusting your search terms" : "Create your first campaign to get started"}
          </p>
          <Button variant="hero" onClick={handleCreateCampaign}>
            <Plus className="w-4 h-4 mr-2" />
            Create Campaign
          </Button>
        </Card>
      )}

      {/* Dialog for Creating/Editing Campaign */}
      <Dialog open={isCreateDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingCampaign ? 'Edit Campaign' : 'Create New Campaign'}
            </DialogTitle>
          </DialogHeader>
          <CreateCampaignForm 
            onClose={handleCloseDialog} 
            editingCampaign={editingCampaign}
            onSuccess={fetchCampaigns}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};

const CreateCampaignForm = ({ 
  onClose, 
  editingCampaign,
  onSuccess 
}: { 
  onClose: () => void;
  editingCampaign?: Campaign | null;
  onSuccess?: () => void;
}) => {
  const [formData, setFormData] = useState({
    name: editingCampaign?.name || "",
    connected_account_id: "",
  });
  const [selectedPost, setSelectedPost] = useState<{
    post_id: string;
    post_url: string;
    platform: string;
    connected_account_id: string;
  } | null>(editingCampaign ? {
    post_id: editingCampaign.post_id,
    post_url: editingCampaign.post_url,
    platform: editingCampaign.platform,
    connected_account_id: editingCampaign.connected_account_id || ""
  } : null);
  const [commentConditions, setCommentConditions] = useState({
    type: 'any' as 'any' | 'keywords',
    keywords: [] as string[],
    checkFollowStatus: true
  });
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [customTemplate, setCustomTemplate] = useState(editingCampaign?.template || "");
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Reset form when dialog opens/closes or editing campaign changes
  useEffect(() => {
    if (editingCampaign) {
      setFormData({
        name: editingCampaign.name,
        connected_account_id: editingCampaign.connected_account_id || "",
      });
      setSelectedPost({
        post_id: editingCampaign.post_id,
        post_url: editingCampaign.post_url,
        platform: editingCampaign.platform,
        connected_account_id: editingCampaign.connected_account_id || ""
      });
      setCustomTemplate(editingCampaign.template);
      loadAutomationRules(editingCampaign.id);
    } else {
      // Reset form for new campaign
      setFormData({
        name: "",
        connected_account_id: "",
      });
      setSelectedPost(null);
      setCommentConditions({
        type: 'any',
        keywords: [],
        checkFollowStatus: true
      });
      setSelectedTemplate("");
      setCustomTemplate("");
      setCurrentStep(1);
    }
  }, [editingCampaign]);

  const loadAutomationRules = async (campaignId: string) => {
    try {
      const { data, error } = await supabase
        .from('automation_rules')
        .select('*')
        .eq('campaign_id', campaignId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        const keywords = data.trigger_comment ? data.trigger_comment.split(',') : [];
        setCommentConditions({
          type: keywords.length > 0 ? 'keywords' : 'any',
          keywords,
          checkFollowStatus: data.check_follow_status
        });
        setCustomTemplate(data.dm_template || editingCampaign?.template || "");
      }
    } catch (error) {
      console.error('Error loading automation rules:', error);
    }
  };

  const handleTemplateSelect = (templateId: string, content: string) => {
    setSelectedTemplate(templateId);
    setCustomTemplate(content);
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Please enter a campaign name",
        variant: "destructive",
      });
      return;
    }

    if (!selectedPost) {
      toast({
        title: "Error",
        description: "Please select a post",
        variant: "destructive",
      });
      return;
    }

    if (commentConditions.type === 'keywords' && commentConditions.keywords.length === 0) {
      toast({
        title: "Error",
        description: "Please add at least one keyword for monitoring",
        variant: "destructive",
      });
      return;
    }

    const template = selectedTemplate ? customTemplate : customTemplate;
    if (!template.trim()) {
      toast({
        title: "Error",
        description: "Please select or create a DM template",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      if (editingCampaign) {
        // Update existing campaign
        const { error: campaignError } = await supabase
          .from('campaigns')
          .update({
            name: formData.name,
            platform: selectedPost.platform,
            post_url: selectedPost.post_url,
            post_id: selectedPost.post_id,
            template: template,
            connected_account_id: selectedPost.connected_account_id,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingCampaign.id);

        if (campaignError) throw campaignError;

        // Update automation rule
        const { error: ruleError } = await supabase
          .from('automation_rules')
          .update({
            trigger_comment: commentConditions.type === 'any' ? '' : commentConditions.keywords.join(','),
            dm_template: template,
            check_follow_status: commentConditions.checkFollowStatus,
            updated_at: new Date().toISOString()
          })
          .eq('campaign_id', editingCampaign.id);

        if (ruleError) throw ruleError;

        toast({
          title: "Success",
          description: "Campaign updated successfully",
        });
      } else {
        // Create new campaign
        const { data: campaign, error: campaignError } = await supabase
          .from('campaigns')
          .insert({
            name: formData.name,
            platform: selectedPost.platform,
            post_url: selectedPost.post_url,
            post_id: selectedPost.post_id,
            template: template,
            user_id: user.id,
            connected_account_id: selectedPost.connected_account_id,
            status: 'active'
          })
          .select()
          .single();

        if (campaignError) throw campaignError;

        // Create automation rule
        const { error: ruleError } = await supabase
          .from('automation_rules')
          .insert({
            campaign_id: campaign.id,
            trigger_comment: commentConditions.type === 'any' ? '' : commentConditions.keywords.join(','),
            dm_template: template,
            check_follow_status: commentConditions.checkFollowStatus,
            is_active: true
          });

        if (ruleError) throw ruleError;

        toast({
          title: "Success",
          description: "Campaign created successfully",
        });
      }
      
      onClose();
      onSuccess?.();
    } catch (error) {
      console.error('Error saving campaign:', error);
      toast({
        title: "Error",
        description: `Failed to ${editingCampaign ? 'update' : 'create'} campaign`,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const canProceedToStep = (step: number) => {
    switch (step) {
      case 2:
        return formData.name.trim() !== "";
      case 3:
        return selectedPost !== null;
      case 4:
        return commentConditions.type === 'any' || commentConditions.keywords.length > 0;
      default:
        return true;
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress Steps */}
      <div className="flex items-center justify-between mb-6">
        {[1, 2, 3, 4].map((step) => (
          <div key={step} className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                step <= currentStep
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {step}
            </div>
            {step < 4 && (
              <div
                className={`w-16 h-0.5 mx-2 transition-colors ${
                  step < currentStep ? 'bg-primary' : 'bg-muted'
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {/* Step Content */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-card-foreground">Campaign Details</h3>
            <p className="text-sm text-muted-foreground">Give your campaign a name</p>
          </div>
          <div>
            <label className="text-sm font-medium text-card-foreground">Campaign Name</label>
            <Input 
              placeholder="Enter campaign name..." 
              className="mt-1"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
            />
          </div>
        </div>
      )}

      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-card-foreground">Select Post</h3>
            <p className="text-sm text-muted-foreground">Choose which post to monitor for comments</p>
          </div>
          <PostSelector 
            onPostSelect={setSelectedPost}
            selectedPost={selectedPost}
          />
        </div>
      )}

      {currentStep === 3 && (
        <div className="space-y-4">
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-card-foreground">Comment Conditions</h3>
            <p className="text-sm text-muted-foreground">Define which comments should trigger your DM</p>
          </div>
          <CommentConditions
            conditions={commentConditions}
            onChange={setCommentConditions}
          />
        </div>
      )}

      {currentStep === 4 && (
        <div className="space-y-4">
          <div className="text-center mb-6">
            <h3 className="text-lg font-semibold text-card-foreground">DM Template</h3>
            <p className="text-sm text-muted-foreground">Choose or create the message to send</p>
          </div>
          <DMTemplateManager
            selectedTemplate={selectedTemplate}
            onTemplateSelect={handleTemplateSelect}
            customTemplate={customTemplate}
            onCustomTemplateChange={setCustomTemplate}
          />
        </div>
      )}

      {/* Navigation */}
      <div className="flex gap-3 pt-6 border-t">
        {currentStep > 1 && (
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => setCurrentStep(currentStep - 1)}
            disabled={loading}
          >
            Previous
          </Button>
        )}
        
        <div className="flex-1" />
        
        {currentStep < 4 ? (
          <Button 
            type="button" 
            variant="hero"
            onClick={() => setCurrentStep(currentStep + 1)}
            disabled={!canProceedToStep(currentStep + 1)}
          >
            Next
          </Button>
        ) : (
          <Button 
            type="button" 
            variant="hero"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? 
              (editingCampaign ? "Updating..." : "Creating...") : 
              (editingCampaign ? "Update Campaign" : "Create Campaign")
            }
          </Button>
        )}
        
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
      </div>
    </div>
  );
};

export default CampaignManager;
