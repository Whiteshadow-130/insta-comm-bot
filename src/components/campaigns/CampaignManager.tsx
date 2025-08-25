import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

const CampaignManager = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const campaigns = [
    {
      id: 1,
      name: "Summer Sale Promotion",
      platform: "instagram",
      status: "active",
      postUrl: "https://instagram.com/p/abc123",
      template: "Hey {{username}}! 🌞 Thanks for your interest in our summer sale! Use code SUMMER20 for 20% off. Shop now: link.com/sale",
      messagesSent: 456,
      responseRate: 28.3,
      leadsGenerated: 89,
      createdAt: "2024-01-15",
      lastActive: "2 hours ago"
    },
    {
      id: 2,
      name: "Product Launch Announcement",
      platform: "facebook",
      status: "active",
      postUrl: "https://facebook.com/post/xyz789",
      template: "Hi {{username}}! 🚀 Excited to see you're interested in our new product! Get early access here: link.com/early-access",
      messagesSent: 234,
      responseRate: 31.2,
      leadsGenerated: 67,
      createdAt: "2024-01-20",
      lastActive: "5 minutes ago"
    },
    {
      id: 3,
      name: "Weekly Contest",
      platform: "instagram",
      status: "paused",
      postUrl: "https://instagram.com/p/def456",
      template: "Thanks for participating {{username}}! 🎉 Check your DMs for contest details and good luck!",
      messagesSent: 123,
      responseRate: 19.5,
      leadsGenerated: 24,
      createdAt: "2024-01-10",
      lastActive: "1 day ago"
    }
  ];

  const filteredCampaigns = campaigns.filter(campaign =>
    campaign.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-card-foreground">Campaign Manager</h1>
          <p className="text-muted-foreground">Create and manage your auto-DM campaigns</p>
        </div>
        
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="hero" size="lg">
              <Plus className="w-4 h-4 mr-2" />
              Create Campaign
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Campaign</DialogTitle>
            </DialogHeader>
            <CreateCampaignForm onClose={() => setIsCreateDialogOpen(false)} />
          </DialogContent>
        </Dialog>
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
                    <strong>Post URL:</strong> {campaign.postUrl}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <strong>Template:</strong> {campaign.template}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <strong>Last Active:</strong> {campaign.lastActive}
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
                    <p className="text-xl font-bold text-card-foreground">{campaign.messagesSent}</p>
                    <p className="text-xs text-muted-foreground">Messages</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-accent mb-1">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <p className="text-xl font-bold text-card-foreground">{campaign.responseRate}%</p>
                    <p className="text-xs text-muted-foreground">Response</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 text-success mb-1">
                      <Users className="w-4 h-4" />
                    </div>
                    <p className="text-xl font-bold text-card-foreground">{campaign.leadsGenerated}</p>
                    <p className="text-xs text-muted-foreground">Leads</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm">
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
                  <Button variant="outline" size="sm">
                    <Edit className="w-3 h-3 mr-1" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm">
                    <Copy className="w-3 h-3 mr-1" />
                    Clone
                  </Button>
                  <Button variant="outline" size="sm">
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
          <Button variant="hero" onClick={() => setIsCreateDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Campaign
          </Button>
        </Card>
      )}
    </div>
  );
};

const CreateCampaignForm = ({ onClose }: { onClose: () => void }) => {
  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium text-card-foreground">Campaign Name</label>
        <Input placeholder="Enter campaign name..." className="mt-1" />
      </div>
      
      <div>
        <label className="text-sm font-medium text-card-foreground">Platform</label>
        <Select>
          <SelectTrigger className="mt-1">
            <SelectValue placeholder="Select platform" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="instagram">Instagram</SelectItem>
            <SelectItem value="facebook">Facebook</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium text-card-foreground">Post URL</label>
        <Input placeholder="https://instagram.com/p/..." className="mt-1" />
      </div>

      <div>
        <label className="text-sm font-medium text-card-foreground">DM Template</label>
        <Textarea 
          placeholder="Hey {{username}}! Thanks for your comment..."
          className="mt-1 min-h-24"
        />
        <p className="text-xs text-muted-foreground mt-1">
          Use {"{username}"} for personalization
        </p>
      </div>

      <div className="flex gap-3 pt-4">
        <Button variant="hero" className="flex-1">
          Create Campaign
        </Button>
        <Button variant="outline" className="flex-1" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
};

export default CampaignManager;