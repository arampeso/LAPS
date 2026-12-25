-- Every minute, the server is told to publish approved posts whose time has come. Vercel itself
-- can only start tasks once a day in its free plan. The request needs no secret, because it only
-- triggers what is due anyway.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('publish-due-posts', '* * * * *', $$
  select net.http_post(
    url := 'https://laps-blush.vercel.app/api/posts/publish-due',
    timeout_milliseconds := 60000
  )
  where exists (
    select 1 from public.posts where status = 'approved' and scheduled_at <= now()
  )
$$);
