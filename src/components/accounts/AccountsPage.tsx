import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { 
  Instagram,
  Facebook,
  Plus,
  Search,
  Users,
  MessageSquare,
  TrendingUp,
  ExternalLink,
  Settings
} from "lucide-react";

interface Account {
  platform: string;
  account_name: string;
  campaign_count: number;
  total_messages: number;
  last_used: string;
  campaigns: string[];
}

const AccountsPage = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchContactedAccounts();
  }, []);

  const fetchContactedAccounts = async () => {
    try {
      // Fetch campaigns to get contacted accounts
      const { data: campaigns, error } = await supabase
        .from('campaigns')
        .select('platform, name, post_url, created_at');

      if (error) throw error;

      // Extract unique accounts from campaigns
      const accountMap = new Map<string, Account>();

      campaigns?.forEach((campaign) => {
        // Extract account name from post URL
        let accountName = '';
        if (campaign.platform === 'instagram') {
          const match = campaign.post_url.match(/instagram\.com\/([^\/]+)/);
          accountName = match ? `@${match[1]}` : 'Unknown Account';
        } else if (campaign.platform === 'facebook') {
          const match = campaign.post_url.match(/facebook\.com\/([^\/]+)/);
          accountName = match ? match[1] : 'Unknown Page';
        }

        const accountKey = `${campaign.platform}-${accountName}`;
        
        if (accountMap.has(accountKey)) {
          const existing = accountMap.get(accountKey)!;
          existing.campaign_count += 1;
          existing.campaigns.push(campaign.name);
          if (new Date(campaign.created_at) > new Date(existing.last_used)) {
            existing.last_used = campaign.created_at;
          }
        } else {
          accountMap.set(accountKey, {
            platform: campaign.platform,
            account_name: accountName,
            campaign_count: 1,
            total_messages: 0, // Will be updated with actual message count
            last_used: campaign.created_at,
            campaigns: [campaign.name]
          });
        }
      });

      setAccounts(Array.from(accountMap.values()));
    } catch (error) {
      console.error('Error fetching accounts:', error);
      toast({
        title: "Error",
        description: "Failed to load contacted accounts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredAccounts = accounts.filter(account =>
    account.account_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading accounts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-card-foreground">Contacted Accounts</h1>
          <p className="text-muted-foreground">Facebook and Instagram accounts used in your campaigns</p>
        </div>
        
        <Button variant="hero" size="lg">
          <Plus className="w-4 h-4 mr-2" />
          Connect Account
        </Button>
      </div>

      {/* Search */}
      <Card className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Search accounts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </Card>

      {/* Accounts Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredAccounts.map((account, index) => (
          <Card key={index} className="hover:shadow-elegant transition-all duration-300">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {account.platform === "instagram" ? (
                    <div className="p-2 rounded-lg bg-gradient-primary">
                      <Instagram className="w-5 h-5 text-primary-foreground" />
                    </div>
                  ) : (
                    <div className="p-2 rounded-lg bg-gradient-primary">
                      <Facebook className="w-5 h-5 text-primary-foreground" />
                    </div>
                  )}
                  <div>
                    <CardTitle className="text-lg">{account.account_name}</CardTitle>
                    <Badge variant="secondary" className="mt-1">
                      {account.platform}
                    </Badge>
                  </div>
                </div>
                <Button variant="ghost" size="sm">
                  <Settings className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="flex items-center justify-center gap-1 text-primary mb-1">
                    <MessageSquare className="w-3 h-3" />
                  </div>
                  <p className="text-lg font-bold text-card-foreground">{account.campaign_count}</p>
                  <p className="text-xs text-muted-foreground">Campaigns</p>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-1 text-accent mb-1">
                    <TrendingUp className="w-3 h-3" />
                  </div>
                  <p className="text-lg font-bold text-card-foreground">{account.total_messages}</p>
                  <p className="text-xs text-muted-foreground">Messages</p>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-1 text-success mb-1">
                    <Users className="w-3 h-3" />
                  </div>
                  <p className="text-lg font-bold text-card-foreground">0</p>
                  <p className="text-xs text-muted-foreground">Leads</p>
                </div>
              </div>

              {/* Last Used */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  Last used: {new Date(account.last_used).toLocaleDateString()}
                </p>
              </div>

              {/* Campaigns Used In */}
              <div>
                <p className="text-sm font-medium text-card-foreground mb-2">Campaigns used in:</p>
                <div className="space-y-1">
                  {account.campaigns.slice(0, 3).map((campaign, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground truncate">{campaign}</span>
                      <ExternalLink className="w-3 h-3 text-muted-foreground" />
                    </div>
                  ))}
                  {account.campaigns.length > 3 && (
                    <p className="text-xs text-muted-foreground">
                      +{account.campaigns.length - 3} more campaigns
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" size="sm" className="flex-1">
                  View Details
                </Button>
                <Button variant="outline" size="sm" className="flex-1">
                  Analytics
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredAccounts.length === 0 && (
        <Card className="p-12 text-center">
          <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-card-foreground mb-2">No contacted accounts found</h3>
          <p className="text-muted-foreground mb-4">
            {searchTerm ? "Try adjusting your search terms" : "Create campaigns to start contacting accounts"}
          </p>
          <Button variant="hero">
            <Plus className="w-4 h-4 mr-2" />
            Create Campaign
          </Button>
        </Card>
      )}
    </div>
  );
};

export default AccountsPage;