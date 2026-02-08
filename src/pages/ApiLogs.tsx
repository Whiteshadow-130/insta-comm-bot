import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "@/components/layout/Sidebar";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RefreshCw, FileText, Clock, AlertCircle, CheckCircle2, Filter } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface ApiLog {
  id: string;
  function_name: string;
  method: string;
  status_code: number;
  request_body: any;
  response_body: any;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
}

const ApiLogs = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ApiLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [functionFilter, setFunctionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedLog, setSelectedLog] = useState<ApiLog | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) { navigate("/auth"); return; }
      setUser(session.user);
      setLoading(false);
    };
    checkAuth();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (!session?.user) { navigate("/auth"); return; }
      setUser(session.user);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (user) fetchLogs();
  }, [user, functionFilter, statusFilter]);

  const fetchLogs = async () => {
    setLogsLoading(true);
    try {
      let query = supabase
        .from('api_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (functionFilter !== "all") {
        query = query.eq('function_name', functionFilter);
      }
      if (statusFilter === "success") {
        query = query.lt('status_code', 400);
      } else if (statusFilter === "error") {
        query = query.gte('status_code', 400);
      }

      const { data, error } = await query;
      if (error) throw error;
      setLogs((data as ApiLog[]) || []);
    } catch (error) {
      console.error('Error fetching logs:', error);
      toast({ title: "Error", description: "Failed to fetch logs", variant: "destructive" });
    } finally {
      setLogsLoading(false);
    }
  };

  const getStatusBadge = (code: number) => {
    if (code < 300) return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">{code}</Badge>;
    if (code < 400) return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">{code}</Badge>;
    return <Badge className="bg-red-500/10 text-red-600 border-red-500/20">{code}</Badge>;
  };

  const getMethodBadge = (method: string) => {
    const colors: Record<string, string> = {
      POST: "bg-blue-500/10 text-blue-600 border-blue-500/20",
      GET: "bg-green-500/10 text-green-600 border-green-500/20",
      CRON: "bg-purple-500/10 text-purple-600 border-purple-500/20",
    };
    return <Badge className={colors[method] || "bg-muted text-muted-foreground"}>{method}</Badge>;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        <div className="p-6 max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <FileText className="w-8 h-8 text-primary" />
              <div>
                <h1 className="text-3xl font-bold">API Logs</h1>
                <p className="text-muted-foreground">Monitor all edge function activity</p>
              </div>
            </div>
            <Button onClick={fetchLogs} variant="outline" size="sm" disabled={logsLoading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${logsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <FileText className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{logs.length}</p>
                  <p className="text-xs text-muted-foreground">Total Logs</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
                <div>
                  <p className="text-2xl font-bold">{logs.filter(l => l.status_code < 400).length}</p>
                  <p className="text-xs text-muted-foreground">Successful</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <AlertCircle className="w-8 h-8 text-red-500" />
                <div>
                  <p className="text-2xl font-bold">{logs.filter(l => l.status_code >= 400).length}</p>
                  <p className="text-xs text-muted-foreground">Errors</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <Clock className="w-8 h-8 text-muted-foreground" />
                <div>
                  <p className="text-2xl font-bold">
                    {logs.length > 0 ? Math.round(logs.reduce((a, l) => a + (l.duration_ms || 0), 0) / logs.length) : 0}ms
                  </p>
                  <p className="text-xs text-muted-foreground">Avg Duration</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <div className="flex gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <Select value={functionFilter} onValueChange={setFunctionFilter}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="All Functions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Functions</SelectItem>
                  <SelectItem value="create-campaign">create-campaign</SelectItem>
                  <SelectItem value="webhook-handler">webhook-handler</SelectItem>
                  <SelectItem value="fetch-posts">fetch-posts</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="error">Errors</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Logs Table */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Logs</CardTitle>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No API logs yet. Logs will appear when edge functions are called.</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Time</TableHead>
                        <TableHead>Function</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Error</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logs.map((log) => (
                        <TableRow
                          key={log.id}
                          className="cursor-pointer"
                          onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                        >
                          <TableCell className="text-xs whitespace-nowrap">{formatDate(log.created_at)}</TableCell>
                          <TableCell className="font-mono text-xs">{log.function_name}</TableCell>
                          <TableCell>{getMethodBadge(log.method)}</TableCell>
                          <TableCell>{getStatusBadge(log.status_code)}</TableCell>
                          <TableCell className="text-xs">{log.duration_ms ? `${log.duration_ms}ms` : '-'}</TableCell>
                          <TableCell className="text-xs text-red-500 max-w-[200px] truncate">
                            {log.error_message || '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>

          {/* Log Detail */}
          {selectedLog && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  <span>Log Detail — {selectedLog.function_name}</span>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedLog(null)}>✕</Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Request Body</p>
                    <pre className="bg-muted p-3 rounded text-xs overflow-auto max-h-48">
                      {selectedLog.request_body ? JSON.stringify(selectedLog.request_body, null, 2) : 'N/A'}
                    </pre>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Response Body</p>
                    <pre className="bg-muted p-3 rounded text-xs overflow-auto max-h-48">
                      {selectedLog.response_body ? JSON.stringify(selectedLog.response_body, null, 2) : 'N/A'}
                    </pre>
                  </div>
                </div>
                {selectedLog.error_message && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Error Message</p>
                    <pre className="bg-red-500/10 text-red-600 p-3 rounded text-xs">{selectedLog.error_message}</pre>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};

export default ApiLogs;
