import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const useRealTimeStats = () => {
  const [stats, setStats] = useState({
    messagesSent: 0,
    activeCampaigns: 0,
    responseRate: 0,
    newLeads: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch total messages sent
      const { count: messagesCount } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('campaign_id', user.id);

      // Fetch active campaigns
      const { count: campaignsCount } = await supabase
        .from('campaigns')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'active');

      // Fetch events (comments) for response rate calculation
      const { count: eventsCount } = await supabase
        .from('events')
        .select('*', { count: 'exact', head: true });

      const responseRate = messagesCount && eventsCount ? 
        ((messagesCount / eventsCount) * 100) : 0;

      setStats({
        messagesSent: messagesCount || 0,
        activeCampaigns: campaignsCount || 0,
        responseRate: Math.round(responseRate * 10) / 10,
        newLeads: messagesCount || 0 // Using messages as leads proxy for now
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  return { stats, loading, refetch: fetchStats };
};

export const useRealTimeCampaigns = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('campaigns')
        .select(`
          *,
          connected_accounts(platform, account_name),
          messages(count),
          events(count)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;

      const transformedData = data?.map(campaign => ({
        ...campaign,
        messages: campaign.messages?.length || 0,
        events: campaign.events?.length || 0,
        responseRate: campaign.events?.length && campaign.messages?.length ? 
          ((campaign.messages.length / campaign.events.length) * 100).toFixed(1) : '0.0'
      })) || [];

      setCampaigns(transformedData);
    } catch (error) {
      console.error('Error fetching campaigns:', error);
    } finally {
      setLoading(false);
    }
  };

  return { campaigns, loading, refetch: fetchCampaigns };
};

export const useRealTimeActivity = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchActivities();
  }, []);

  const fetchActivities = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch recent messages
      const { data: messages } = await supabase
        .from('messages')
        .select(`
          *,
          campaigns(name)
        `)
        .order('sent_at', { ascending: false })
        .limit(10);

      // Fetch recent events (comments)
      const { data: events } = await supabase
        .from('events')
        .select(`
          *,
          campaigns(name)
        `)
        .order('created_at', { ascending: false })
        .limit(10);

      // Combine and sort activities
      const allActivities = [
        ...(messages?.map(msg => ({
          id: msg.id,
          type: 'message_sent',
          content: `DM sent to ${msg.recipient_name || 'user'} for ${msg.campaigns?.name || 'campaign'}`,
          time: new Date(msg.sent_at).toLocaleString(),
          status: msg.status === 'sent' ? 'success' : 'error'
        })) || []),
        ...(events?.map(event => ({
          id: event.id,
          type: 'comment_received',
          content: `New comment from ${event.commenter_name} on ${event.campaigns?.name || 'campaign'}`,
          time: new Date(event.created_at).toLocaleString(),
          status: 'info'
        })) || [])
      ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 10);

      setActivities(allActivities);
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoading(false);
    }
  };

  return { activities, loading, refetch: fetchActivities };
};