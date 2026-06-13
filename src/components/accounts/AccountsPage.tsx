import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import FacebookAppForm from "./FacebookAppForm";
import UserFacebookApps from "./UserFacebookApps";
import {
  Instagram,
  Facebook,
  Plus,
  Search,
  Users,
  MessageSquare,
  TrendingUp,
  ExternalLink,
  Settings,
  RefreshCw,
  Link,
  KeyRound
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ConnectedAccount {
  id: string;
  platform: string;
  account_name: string;
  account_id: string;
  is_active: boolean;
  created_at: string;
  post_count?: number;
  campaign_count?: number;
}

const AccountsPage = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [isConnectDialogOpen, setIsConnectDialogOpen] = useState(false);
  const [reauthAccount, setReauthAccount] = useState<ConnectedAccount | null>(null);
  const [newToken, setNewToken] = useState("");
  const [savingToken, setSavingToken] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchConnectedAccounts();
  }, []);

  const fetchConnectedAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from('connected_accounts')
        .select(`
          *,
          social_posts!connected_account_id(count),
          campaigns!connected_account_id(count)
        `)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Transform data to include counts
      const transformedData = data?.map(account => ({
        ...account,
        post_count: account.social_posts?.length || 0,
        campaign_count: account.campaigns?.length || 0
      })) || [];

      setAccounts(transformedData);
    } catch (error) {
      console.error('Error fetching connected accounts:', error);
      toast({
        title: "Error",
        description: "Failed to load connected accounts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConnectFacebook = async () => {
    try {
      // Get the Facebook App ID from the backend
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const response = await supabase.functions.invoke('facebook-connect', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.error) {
        throw response.error;
      }

      // Redirect to the Facebook OAuth URL returned by the function
      if (response.data?.authUrl) {
        window.location.href = response.data.authUrl;
      }
    } catch (error) {
      console.error('Error initiating Facebook connection:', error);
      toast({
        title: "Error",
        description: "Failed to initiate Facebook connection",
        variant: "destructive",
      });
    }
  };

  const handleConnectWithUserApp = async (facebookAppId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const response = await supabase.functions.invoke('user-facebook-connect', {
        body: { facebookAppId },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.error) {
        throw response.error;
      }

      toast({
        title: "Success",
        description: `Connected ${response.data.totalAccounts} accounts successfully`,
      });

      // Refresh accounts and close dialog
      fetchConnectedAccounts();
      setIsConnectDialogOpen(false);
    } catch (error) {
      console.error('Error connecting with user app:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to connect accounts",
        variant: "destructive",
      });
    }
  };

  const fetchAccountPosts = async (accountId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const response = await supabase.functions.invoke('fetch-posts', {
        body: { accountId },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.error) throw response.error;

      toast({
        title: "Success",
        description: `Fetched ${response.data.total} posts`,
      });

      // Refresh accounts to show updated post count
      fetchConnectedAccounts();
    } catch (error) {
      console.error('Error fetching posts:', error);
      toast({
        title: "Error",
        description: "Failed to fetch posts",
        variant: "destructive",
      });
    }
  };

  const handleReauthenticate = async () => {
    if (!reauthAccount || !newToken.trim()) return;
    setSavingToken(true);
    try {
      const { error } = await supabase
        .from('connected_accounts')
        .update({ access_token: newToken.trim(), is_active: true })
        .eq('id', reauthAccount.id);

      if (error) throw error;

      toast({
        title: "Token updated",
        description: `Access token refreshed for ${reauthAccount.account_name}`,
      });
      setReauthAccount(null);
      setNewToken("");
      fetchConnectedAccounts();
    } catch (error: any) {
      console.error('Error updating token:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to update access token",
        variant: "destructive",
      });
    } finally {
      setSavingToken(false);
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
        
        <Dialog open={isConnectDialogOpen} onOpenChange={setIsConnectDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="hero" size="lg">
              <Plus className="w-4 h-4 mr-2" />
              Connect Account
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Connect Social Media Account</DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="connect" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="connect">Connect Accounts</TabsTrigger>
                <TabsTrigger value="add-app">Add New App</TabsTrigger>
              </TabsList>
              
              <TabsContent value="connect" className="space-y-4">
                <UserFacebookApps onConnectWithApp={handleConnectWithUserApp} />
              </TabsContent>
              
              <TabsContent value="add-app" className="space-y-4">
                <FacebookAppForm onSuccess={() => {
                  setIsConnectDialogOpen(false);
                  fetchConnectedAccounts();
                }} />
              </TabsContent>
              
              <TabsContent value="legacy" className="space-y-4">
                <div className="text-center p-6 border border-destructive rounded-lg bg-destructive/5">
                  <h3 className="font-semibold text-destructive mb-2">Legacy Method Deprecated</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Facebook no longer allows combining login API with Instagram Page API. 
                    Please use your own Facebook app instead.
                  </p>
                  <Button 
                    onClick={handleConnectFacebook} 
                    variant="outline"
                    disabled
                    className="w-full"
                  >
                    <Facebook className="w-4 h-4 mr-2" />
                    Connect Facebook & Instagram (Disabled)
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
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
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary">
                        {account.platform}
                      </Badge>
                      <Badge variant={account.is_active ? "default" : "destructive"}>
                        {account.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => fetchAccountPosts(account.id)}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Re-authenticate (update access token)"
                    onClick={() => { setReauthAccount(account); setNewToken(""); }}
                  >
                    <KeyRound className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm">
                    <Settings className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="flex items-center justify-center gap-1 text-primary mb-1">
                    <MessageSquare className="w-3 h-3" />
                  </div>
                  <p className="text-lg font-bold text-card-foreground">{account.post_count || 0}</p>
                  <p className="text-xs text-muted-foreground">Posts</p>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-1 text-accent mb-1">
                    <TrendingUp className="w-3 h-3" />
                  </div>
                  <p className="text-lg font-bold text-card-foreground">{account.campaign_count || 0}</p>
                  <p className="text-xs text-muted-foreground">Campaigns</p>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-1 text-success mb-1">
                    <Users className="w-3 h-3" />
                  </div>
                  <p className="text-lg font-bold text-card-foreground">0</p>
                  <p className="text-xs text-muted-foreground">Messages</p>
                </div>
              </div>

              {/* Last Connected */}
              <div className="text-center">
                <p className="text-sm text-muted-foreground">
                  Connected: {new Date(account.created_at).toLocaleDateString()}
                </p>
              </div>

              {/* Account Info */}
              <div>
                <p className="text-sm font-medium text-card-foreground mb-2">Account ID:</p>
                <p className="text-xs text-muted-foreground font-mono bg-muted p-2 rounded">
                  {account.account_id}
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button variant="outline" size="sm" className="flex-1">
                  <Link className="w-3 h-3 mr-1" />
                  View Posts
                </Button>
                <Button variant="outline" size="sm" className="flex-1">
                  <TrendingUp className="w-3 h-3 mr-1" />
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
          <h3 className="text-lg font-medium text-card-foreground mb-2">No connected accounts found</h3>
          <p className="text-muted-foreground mb-4">
            {searchTerm ? "Try adjusting your search terms" : "Connect your Facebook and Instagram accounts to start creating automated campaigns"}
          </p>
          <Button variant="hero" onClick={() => setIsConnectDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Connect Account
          </Button>
        </Card>
      )}

      {/* Re-authenticate dialog */}
      <Dialog open={!!reauthAccount} onOpenChange={(open) => { if (!open) { setReauthAccount(null); setNewToken(""); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Re-authenticate {reauthAccount?.account_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Paste a fresh access token for this account. For Instagram/Facebook Page automation, use a long-lived <strong>Page Access Token</strong> with scopes like <code>instagram_basic</code>, <code>instagram_manage_comments</code>, <code>instagram_manage_messages</code>, <code>pages_messaging</code>, and <code>pages_read_engagement</code>.
            </p>
            <div className="space-y-2">
              <Label htmlFor="new-token">New Access Token</Label>
              <Textarea
                id="new-token"
                value={newToken}
                onChange={(e) => setNewToken(e.target.value)}
                placeholder="EAAG..."
                rows={5}
                className="font-mono text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setReauthAccount(null); setNewToken(""); }} disabled={savingToken}>
                Cancel
              </Button>
              <Button onClick={handleReauthenticate} disabled={!newToken.trim() || savingToken}>
                {savingToken ? "Updating..." : "Update Token"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AccountsPage;