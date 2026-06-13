ANSYS Learning Monitor

How to run:
1. Open a terminal in this folder.
2. Run: node server.js
3. Student page: http://localhost:3000
4. Monitor page: http://localhost:3000/admin

What changed:
- Students only see the learning roadmap, progress, resources, notes, and completion buttons.
- Click/activity monitoring is stored on the server and shown only on the monitor page.
- Login uses student name only. No password is required.
- The same student name cannot be actively logged in twice at the same time.
- Monitoring data is saved in monitor-data.json next to server.js.

For use across multiple computers on the same network, run the server on one computer and ask students to open:
http://SERVER-IP:3000

Keep the monitor page for your team:
http://SERVER-IP:3000/admin
