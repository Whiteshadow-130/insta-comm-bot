import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { RefreshCw, ExternalLink, Calendar, MessageSquare } from "lucide-react";

interface SocialPost {
  id: string;
  post_id: string;
  post_url: string;
  post_content: string;
  post_image_url?: string;
  platform: string;
  created_at: string;
  connected_account_id: string;
}

interface ConnectedAccount {
  id: string;
  platform: string;
  account_name: string;
}

interface PostSelectorProps {
  onPostSelect: (post: { post_id: string; post_url: string; platform: string; connected_account_id: string }) => void;
  selectedPost?: { post_id: string; post_url: string; platform: string; connected_account_id: string } | null;
}

const PostSelector = ({ onPostSelect, selectedPost }: PostSelectorProps) => {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string>("");
  const [customUrl, setCustomUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchAccounts();
  }, []);

  useEffect(() => {
    if (selectedAccount) {
      fetchPosts(selectedAccount);
    }
  }, [selectedAccount]);

  const fetchAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from('connected_accounts')
        .select('id, platform, account_name')
        .eq('is_active', true);

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error fetching accounts:', error);
    }
  };

  const fetchPosts = async (accountId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('social_posts')
        .select('*')
        .eq('connected_account_id', accountId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      setPosts(data || []);
    } catch (error) {
      console.error('Error fetching posts:', error);
      toast({
        title: "Error",
        description: "Failed to load posts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshPosts = async (accountId: string) => {
    setRefreshing(accountId);
    try {
      const { error } = await supabase.functions.invoke('fetch-posts', {
        body: { accountId }
      });

      if (error) throw error;

      toast({
        title: "Success",
        description: "Posts refreshed successfully",
      });

      await fetchPosts(accountId);
    } catch (error) {
      console.error('Error refreshing posts:', error);
      toast({
        title: "Error",
        description: "Failed to refresh posts",
        variant: "destructive",
      });
    } finally {
      setRefreshing(null);
    }
  };

  const handleCustomUrlSubmit = () => {
    if (!customUrl.trim()) return;

    const account = accounts.find(acc => acc.id === selectedAccount);
    if (!account) {
      toast({
        title: "Error",
        description: "Please select an account first",
        variant: "destructive",
      });
      return;
    }

    // Extract post ID from URL
    const postId = customUrl.split('/').pop() || customUrl;
    
    onPostSelect({
      post_id: postId,
      post_url: customUrl,
      platform: account.platform,
      connected_account_id: account.id
    });
  };

  const handlePostSelect = (post: SocialPost) => {
    onPostSelect({
      post_id: post.post_id,
      post_url: post.post_url,
      platform: post.platform,
      connected_account_id: post.connected_account_id
    });
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium text-card-foreground">Connected Account</label>
          <Select value={selectedAccount} onValueChange={setSelectedAccount}>
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Select an account" />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {account.platform}
                    </Badge>
                    {account.account_name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedAccount && (
          <Tabs defaultValue="posts" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="posts">Select from Posts</TabsTrigger>
              <TabsTrigger value="custom">Enter Post URL</TabsTrigger>
            </TabsList>
            
            <TabsContent value="posts" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-card-foreground">Recent Posts</h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRefreshPosts(selectedAccount)}
                  disabled={refreshing === selectedAccount}
                >
                  <RefreshCw className={`w-3 h-3 mr-1 ${refreshing === selectedAccount ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>

              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading posts...</div>
              ) : posts.length === 0 ? (
                <div className="text-center py-8">
                  <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground">No posts found</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => handleRefreshPosts(selectedAccount)}
                  >
                    <RefreshCw className="w-3 h-3 mr-1" />
                    Sync Posts
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {posts.map((post) => (
                    <Card
                      key={post.id}
                      className={`p-3 cursor-pointer transition-all duration-200 hover:shadow-sm ${
                        selectedPost?.post_id === post.post_id ? 'ring-2 ring-primary' : ''
                      }`}
                      onClick={() => handlePostSelect(post)}
                    >
                      <div className="flex items-start gap-3">
                        {post.post_image_url && (
                          <img
                            src={post.post_image_url}
                            alt="Post thumbnail"
                            className="w-12 h-12 rounded object-cover flex-shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-card-foreground line-clamp-2">
                            {post.post_content || "No caption"}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Calendar className="w-3 h-3" />
                              {new Date(post.created_at).toLocaleDateString()}
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-auto p-0 text-xs text-muted-foreground hover:text-primary"
                              onClick={(e) => {
                                e.stopPropagation();
                                window.open(post.post_url, '_blank');
                              }}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="custom" className="space-y-4">
              <div>
                <label className="text-sm font-medium text-card-foreground">Post URL</label>
                <div className="flex gap-2 mt-1">
                  <Input
                    placeholder="https://instagram.com/p/... or https://facebook.com/..."
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                  />
                  <Button onClick={handleCustomUrlSubmit} disabled={!customUrl.trim()}>
                    Select
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}

        {selectedPost && (
          <Card className="p-3 bg-primary/5 border-primary/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-card-foreground">Selected Post</p>
                <p className="text-xs text-muted-foreground">{selectedPost.post_url}</p>
              </div>
              <Badge variant="default">{selectedPost.platform}</Badge>
            </div>
          </Card>
        )}
      </div>
    </Card>
  );
};

export default PostSelector;