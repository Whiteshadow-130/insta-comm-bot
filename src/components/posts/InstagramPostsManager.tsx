import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  RefreshCw, ExternalLink, Calendar, MessageSquare, Send, ArrowLeft, Image as ImageIcon, User, Search
} from "lucide-react";

interface SocialPost {
  id: string;
  post_id: string;
  post_url: string;
  post_content: string | null;
  post_image_url: string | null;
  platform: string;
  created_at: string;
  connected_account_id: string;
}

interface ConnectedAccount {
  id: string;
  platform: string;
  account_name: string;
  access_token: string;
}

interface Comment {
  id: string;
  instagram_comment_id: string;
  post_id: string;
  username: string;
  comment_text: string;
  comment_timestamp: string | null;
  created_at: string;
}

const InstagramPostsManager = () => {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPost, setSelectedPost] = useState<SocialPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [refreshingPosts, setRefreshingPosts] = useState(false);
  const [sendingDm, setSendingDm] = useState<string | null>(null);
  const [accessTokenOverride, setAccessTokenOverride] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    fetchAccounts();
  }, []);

  useEffect(() => {
    if (selectedAccount) fetchPosts(selectedAccount);
  }, [selectedAccount]);

  const fetchAccounts = async () => {
    const { data } = await supabase
      .from("connected_accounts")
      .select("id, platform, account_name, access_token")
      .eq("is_active", true);
    setAccounts((data as ConnectedAccount[]) || []);
  };

  const fetchPosts = async (accountId: string) => {
    setLoadingPosts(true);
    try {
      const { data, error } = await supabase
        .from("social_posts")
        .select("*")
        .eq("connected_account_id", accountId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setPosts(data || []);
    } catch {
      toast({ title: "Error", description: "Failed to load posts", variant: "destructive" });
    } finally {
      setLoadingPosts(false);
    }
  };

  const handleRefreshPosts = async () => {
    if (!selectedAccount) return;
    setRefreshingPosts(true);
    try {
      const { error } = await supabase.functions.invoke("fetch-posts", {
        body: { accountId: selectedAccount },
      });
      if (error) throw error;
      toast({ title: "Success", description: "Posts refreshed" });
      await fetchPosts(selectedAccount);
    } catch {
      toast({ title: "Error", description: "Failed to refresh posts", variant: "destructive" });
    } finally {
      setRefreshingPosts(false);
    }
  };

  const handlePostClick = async (post: SocialPost) => {
    setSelectedPost(post);
    // Load stored comments first
    await loadStoredComments(post.post_id);
  };

  const loadStoredComments = async (postId: string) => {
    const { data } = await supabase
      .from("comments")
      .select("*")
      .eq("post_id", postId)
      .order("comment_timestamp", { ascending: false });
    setComments((data as Comment[]) || []);
  };

  const handleFetchComments = async () => {
    if (!selectedPost) return;
    setLoadingComments(true);
    try {
      const account = accounts.find((a) => a.id === selectedPost.connected_account_id);
      const token = accessTokenOverride || account?.access_token || "";

      const { data, error } = await supabase.functions.invoke("fetch-comments", {
        body: { postId: selectedPost.post_id, accessToken: token },
      });
      if (error) throw error;

      toast({
        title: "Comments Fetched",
        description: `${data.total_fetched} fetched, ${data.total_stored} stored`,
      });
      await loadStoredComments(selectedPost.post_id);
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to fetch comments", variant: "destructive" });
    } finally {
      setLoadingComments(false);
    }
  };

  const handleSendAutoDm = async (comment: Comment) => {
    setSendingDm(comment.id);
    try {
      const { data, error } = await supabase.functions.invoke("send-auto-dm", {
        body: {
          commentId: comment.instagram_comment_id,
          postId: comment.post_id,
          username: comment.username,
          commentText: comment.comment_text,
        },
      });
      if (error) throw error;

      const result = data.results?.[0];
      if (result?.dm_sent) {
        toast({ title: "DM Sent!", description: `Auto DM sent to @${comment.username}` });
      } else {
        toast({
          title: "DM Not Sent",
          description: result ? `DM failed: ${JSON.stringify(result.dm_result)}` : "No matching campaign/rule found",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to send auto DM", variant: "destructive" });
    } finally {
      setSendingDm(null);
    }
  };

  // Post detail view with comments
  if (selectedPost) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedPost(null)}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Posts
          </Button>
        </div>

        {/* Selected post info */}
        <Card className="p-4">
          <div className="flex items-start gap-4">
            {selectedPost.post_image_url ? (
              <img src={selectedPost.post_image_url} alt="" className="w-20 h-20 rounded-lg object-cover" />
            ) : (
              <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center">
                <ImageIcon className="w-8 h-8 text-muted-foreground" />
              </div>
            )}
            <div className="flex-1">
              <p className="text-sm text-card-foreground">{selectedPost.post_content || "No caption"}</p>
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="outline">{selectedPost.platform}</Badge>
                <span className="text-xs text-muted-foreground">
                  {new Date(selectedPost.created_at).toLocaleDateString()}
                </span>
                <Button variant="ghost" size="sm" className="h-auto p-0" onClick={() => window.open(selectedPost.post_url, "_blank")}>
                  <ExternalLink className="w-3 h-3" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Post ID: {selectedPost.post_id}</p>
            </div>
          </div>
        </Card>

        {/* Access token override + fetch button */}
        <Card className="p-4">
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-card-foreground">Fetch Comments from Instagram</h3>
            <div className="flex gap-2">
              <Input
                placeholder="Access token (leave blank to use account token)"
                value={accessTokenOverride}
                onChange={(e) => setAccessTokenOverride(e.target.value)}
                type="password"
                className="flex-1"
              />
              <Button onClick={handleFetchComments} disabled={loadingComments}>
                <RefreshCw className={`w-4 h-4 mr-2 ${loadingComments ? "animate-spin" : ""}`} />
                Fetch Comments
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              You mentioned the authorization token is different — enter it above or it will use the connected account's token.
            </p>
          </div>
        </Card>

        {/* Comments list */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-card-foreground">
              Comments ({comments.length})
            </h3>
          </div>

          {comments.length === 0 ? (
            <Card className="p-8 text-center">
              <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-muted-foreground">No comments yet. Click "Fetch Comments" to load them from Instagram.</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {comments.map((comment) => (
                <Card key={comment.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-card-foreground">@{comment.username}</span>
                          {comment.comment_timestamp && (
                            <span className="text-xs text-muted-foreground">
                              {new Date(comment.comment_timestamp).toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{comment.comment_text}</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSendAutoDm(comment)}
                      disabled={sendingDm === comment.id}
                    >
                      {sendingDm === comment.id ? (
                        <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3 mr-1" />
                      )}
                      Send Auto DM
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Posts list view
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-card-foreground">Instagram Posts</h2>
        <p className="text-sm text-muted-foreground">View all posts and manage comments</p>
      </div>

      {/* Account selector */}
      <div className="flex items-center gap-3">
        <Select value={selectedAccount} onValueChange={setSelectedAccount}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Select account" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((acc) => (
              <SelectItem key={acc.id} value={acc.id}>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{acc.platform}</Badge>
                  {acc.account_name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedAccount && (
          <Button variant="outline" size="sm" onClick={handleRefreshPosts} disabled={refreshingPosts}>
            <RefreshCw className={`w-3 h-3 mr-1 ${refreshingPosts ? "animate-spin" : ""}`} />
            Sync Posts
          </Button>
        )}
      </div>

      {/* Search */}
      {selectedAccount && posts.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by post ID, URL, or caption..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* Posts grid */}
      {!selectedAccount ? (
        <Card className="p-8 text-center">
          <ImageIcon className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-muted-foreground">Select an account to view posts</p>
        </Card>
      ) : loadingPosts ? (
        <div className="text-center py-8 text-muted-foreground">Loading posts...</div>
      ) : posts.length === 0 ? (
        <Card className="p-8 text-center">
          <ImageIcon className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-muted-foreground">No posts found. Click "Sync Posts" to fetch from Instagram.</p>
        </Card>
      ) : (() => {
        const q = searchQuery.toLowerCase();
        const filtered = q
          ? posts.filter(p =>
              p.post_id.toLowerCase().includes(q) ||
              p.post_url.toLowerCase().includes(q) ||
              (p.post_content || "").toLowerCase().includes(q) ||
              p.platform.toLowerCase().includes(q)
            )
          : posts;
        return filtered.length === 0 ? (
          <Card className="p-8 text-center">
            <Search className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-muted-foreground">No posts match "{searchQuery}"</p>
          </Card>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((post) => (
            <Card
              key={post.id}
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:ring-1 hover:ring-primary/20 overflow-hidden"
              onClick={() => handlePostClick(post)}
            >
              {post.post_image_url ? (
                <img src={post.post_image_url} alt="" className="w-full h-48 object-cover" />
              ) : (
                <div className="w-full h-48 bg-muted flex items-center justify-center">
                  <ImageIcon className="w-12 h-12 text-muted-foreground" />
                </div>
              )}
              <div className="p-3">
                <p className="text-sm text-card-foreground line-clamp-2">
                  {post.post_content || "No caption"}
                </p>
                <p className="text-xs text-muted-foreground mt-1 truncate">ID: {post.post_id}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Calendar className="w-3 h-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    {new Date(post.created_at).toLocaleDateString()}
                  </span>
                  <Badge variant="outline" className="text-xs ml-auto">{post.platform}</Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
        );
      })()}
    </div>
  );
};

export default InstagramPostsManager;
