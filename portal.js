function canBlog(){
  return currentMember && (isMD() || hasPosition("GS") || hasPosition("PFC"));
}
function buildBloggerPanel(){
  if (!canBlog()) return;
  const grid = document.getElementById("menu-grid");
  const btn = document.createElement("button");
  btn.id = "blogger-button";
  btn.textContent = "✍️ Blogger Panel";
  btn.style.margin = "0 0 20px";
  btn.onclick = function(){
    const panel = document.getElementById("panel-blogger");
    const open = panel.style.display === "block";
    document.querySelectorAll(".panel").forEach(function(p){ p.style.display = "none"; });
    if (!open){
      panel.style.display = "block";
      panel.scrollIntoView({behavior:"smooth"});
    }
  };
  grid.parentNode.insertBefore(btn, grid.nextSibling);
  const panel = document.createElement("div");
  panel.className = "panel";
  panel.id = "panel-blogger";
  panel.innerHTML = `
    <h2>✍️ Blogger Panel</h2>
    <label>Post to</label>
    <select id="blog-category">
    <option value="announcements">Announcements</option>
    <option value="events">Events</option>
    <option value="constitution">The Constitution</option>
    <option value="minutes">Meeting Minutes</option>
    </select>
    <label>Title</label><input id="blog-title" placeholder="Title">
    <label id="blog-date-label" style="display:none">Event Date</label>
    <input type="date" id="blog-date" style="display:none">
    <label>Content</label>
    <textarea id="blog-body" rows="8" placeholder="Type here..."></textarea>
    <label>Picture (optional)</label>
    <input type="file" id="blog-image" accept="image/*">
    <button id="blog-post-button" onclick="blogPost()">Post</button>
    <p class="message" id="blog-message"></p>`;
  btn.parentNode.insertBefore(panel, btn.nextSibling);
  document.getElementById("blog-category").addEventListener("change", function(){
    const isEvent = this.value === "events";
    document.getElementById("blog-date").style.display = isEvent ? "block" : "none";
    document.getElementById("blog-date-label").style.display = isEvent ? "block" : "none";
  });
}
async function blogPost(){
  const category = document.getElementById("blog-category").value;
  if (!canEditCategory(category)){
    alert("You do not have rights to post there.");
    return;
  }
  const title = document.getElementById("blog-title").value.trim();
  const text = document.getElementById("blog-body").value.trim();
  const file = document.getElementById("blog-image").files[0];
  const msg = document.getElementById("blog-message");
  const button = document.getElementById("blog-post-button");
  if (!title || !text){ alert("Enter a title and the content."); return; }
  button.disabled = true;
  msg.textContent = "Posting..."; msg.className = "message";
  let imageUrl = null;
  if (file){
    const path = Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9.]/g, "_");
    const { error: uploadError } = await supabaseClient.storage
      .from("content-images").upload(path, file);
    if (uploadError){
      msg.textContent = "Picture upload failed: " + uploadError.message;
      msg.className = "message error";
      button.disabled = false;
      return;
    }
    imageUrl = supabaseClient.storage.from("content-images")
      .getPublicUrl(path).data.publicUrl;
  }
  const row = { category: category, title: title, body: text,
    image_url: imageUrl, posted_by: currentMember.full_name,
    created_by_id: currentMember.id,
    status: isMD() ? "approved" : "pending" };
  if (category === "events"){
    row.event_date = document.getElementById("blog-date").value || null;
  }
  const { error } = await supabaseClient.from("content").insert(row);
  button.disabled = false;
  if (error){
    msg.textContent = "Failed: " + error.message;
    msg.className = "message error";
    return;
  }
  msg.textContent = isMD() ? "Posted." : "Submitted for MD approval.";
  msg.className = "message success";
  document.getElementById("blog-title").value = "";
  document.getElementById("blog-body").value = "";
  document.getElementById("blog-image").value = "";
}
function canManageMoney(){
  return currentMember && (isMD() || hasPosition("FA"));
}
function money(n){
  return "₦" + Number(n).toLocaleString("en-NG");
}
async function renderFinancials(){
  const body = document.getElementById("panel-body-financials");
  if (!body || !currentMember) return;
  body.innerHTML = "Loading...";
  let html = "";
  const { data: info } = await supabaseClient.from("content").select("*")
    .eq("category", "contributions").eq("status", "approved")
    .order("created_at", {ascending:false}).limit(1);
  html += `<h3 style="color:#fff;margin-bottom:8px">How to Make Major Contributions</h3>`;
  if (info && info.length){
    html += `<div style="white-space:pre-wrap;margin-bottom:14px">${esc(info[0].body)}</div>`;
  } else {
    html += `<p style="margin-bottom:14px">Contribution details coming soon.</p>`;
  }
  if (canManageMoney()){
    html += `<textarea id="contrib-info" rows="4" placeholder="Bank, account number, account name, instructions...">${info && info.length ? esc(info[0].body) : ""}</textarea><button onclick="saveContribInfo()">${isMD() ? "Save Contribution Details" : "Submit for MD Approval"}</button>`;
    const { data: pendingInfo } = await supabaseClient.from("content").select("*")
      .eq("category","contributions").eq("status","pending")
      .order("created_at", {ascending:false});
    (pendingInfo || []).filter(function(i){
      return isMD() || i.created_by_id === currentMember.id;
    }).forEach(function(i){
      html += `<div class="pending">⏳ Pending contribution details by ${esc(i.posted_by)}</div><div style="white-space:pre-wrap">${esc(i.body)}</div>`;
      if (isMD()){
        html += `<button class="save" onclick="approveContent('${i.id}','contributions')">Approve</button><button class="reject" onclick="rejectContent('${i.id}','contributions')">Reject</button>`;
      }
    });
  }
  const { data: myDebts } = await supabaseClient.from("debts").select("*")
    .eq("member_id", currentMember.id).eq("approval_status", "approved")
    .order("created_at", {ascending:false});
  const unpaid = (myDebts || []).filter(function(d){ return d.status === "unpaid"; });
  const total = unpaid.reduce(function(s,d){ return s + Number(d.amount); }, 0);
  html += `<h3 style="color:#fff;margin:22px 0 8px">My Debts</h3>`;
  html += unpaid.length
    ? `<p style="color:#ff9aa2;font-weight:700">Total owed: ${money(total)}</p>`
    : `<p style="color:#b7e332">You owe nothing. 🎉</p>`;
  html += (myDebts || []).map(function(d){
    const date = new Date(d.created_at).toLocaleDateString("en-GB",
      {day:"numeric", month:"long", year:"numeric"});
    const color = d.status === "unpaid" ? "#ff9aa2" : "#b7e332";
    return `<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0"><strong style="color:#fff">${esc(d.title)}</strong> - ${money(d.amount)}<div style="font-size:13px;color:${color}">${esc(d.status.toUpperCase())} | ${date}${d.note ? " | " + esc(d.note) : ""}</div></div>`;
  }).join("");
  if (canManageMoney()){
    const { data: members } = await supabaseClient.from("members")
      .select("id,full_name,member_code").eq("status","active")
      .order("full_name", {ascending:true});
    const names = {};
    (members || []).forEach(function(m){ names[m.id] = m.full_name; });
    html += `<h3 style="color:#fff;margin:26px 0 8px">FA / MD: Add a Debt</h3>
      <label>Member</label><select id="debt-member">` +
      (members || []).map(function(m){
        return `<option value="${m.id}">${esc(m.full_name)} (${esc(m.member_code)})</option>`;
      }).join("") + `</select>
      <label>Title</label><input id="debt-title" placeholder="e.g. Late fee, Uniform balance">
      <label>Amount (₦)</label><input id="debt-amount" type="number" min="1" placeholder="150">
      <label>Note (optional)</label><input id="debt-note" placeholder="Optional note">
      <button onclick="addDebt()">${isMD() ? "Add Debt" : "Submit for MD Approval"}</button>`;
    const { data: pending } = await supabaseClient.from("debts").select("*")
      .eq("approval_status","pending").order("created_at", {ascending:false});
    const mine = (pending || []).filter(function(d){
      return isMD() || d.created_by_id === currentMember.id;
    });
    if (mine.length){
      html += `<h3 style="color:#EBD58A;margin:26px 0 8px">⏳ Pending MD Approval (${mine.length})</h3>`;
      html += mine.map(function(d){
        return `<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0"><strong style="color:#fff">${esc(names[d.member_id] || "Member")}</strong><br>${esc(d.title)} - ${money(d.amount)}${d.replaces_id ? `<br><span class="pending">Edit of an approved debt</span>` : ""}${isMD() ? `<button class="save" onclick="approveDebt('${d.id}')">Approve</button><button class="reject" onclick="rejectDebt('${d.id}')">Reject</button>` : ""}</div>`;
      }).join("");
    }
    const { data: allDebts } = await supabaseClient.from("debts").select("*")
      .eq("status","unpaid").eq("approval_status","approved")
      .order("created_at", {ascending:false});
    html += `<h3 style="color:#fff;margin:26px 0 8px">All Unpaid Debts (${(allDebts || []).length})</h3>`;
    html += (allDebts || []).length ? allDebts.map(function(d){
      return `<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0"><strong style="color:#fff">${esc(names[d.member_id] || "Member")}</strong><br>${esc(d.title)} - ${money(d.amount)}<button onclick="editDebt('${d.id}')">Edit</button>${isMD() ? `<button class="save" onclick="markDebtPaid('${d.id}')">Mark Paid</button><button class="reject" onclick="deleteDebt('${d.id}')">Remove</button>` : ""}</div>`;
    }).join("") : `<p>Nobody owes anything.</p>`;
  }
  body.innerHTML = html;
}
async function saveContribInfo(){
  const text = document.getElementById("contrib-info").value.trim();
  if (!text){ alert("Type the contribution details first."); return; }
  const { data: info } = await supabaseClient.from("content").select("*")
    .eq("category","contributions").eq("status","approved")
    .order("created_at", {ascending:false}).limit(1);
  const { error } = await supabaseClient.from("content").insert({
    category: "contributions", title: "Contribution Details", body: text,
    posted_by: currentMember.full_name, created_by_id: currentMember.id,
    status: isMD() ? "approved" : "pending",
    replaces_id: (!isMD() && info && info.length) ? info[0].id : null
  });
  if (error){ alert("Failed: " + error.message); return; }
  alert(isMD() ? "Saved." : "Submitted for MD approval.");
  renderFinancials();
}
async function addDebt(){
  const memberId = document.getElementById("debt-member").value;
  const title = document.getElementById("debt-title").value.trim();
  const amount = Number(document.getElementById("debt-amount").value);
  const note = document.getElementById("debt-note").value.trim();
  if (!title || !amount){ alert("Enter a title and amount."); return; }
  const { error } = await supabaseClient.from("debts").insert({
    member_id: memberId, title: title, amount: amount, note: note || null,
    created_by: currentMember.full_name, created_by_id: currentMember.id,
    approval_status: isMD() ? "approved" : "pending"
  });
  if (error){ alert("Failed: " + error.message); return; }
  alert(isMD() ? "Debt added." : "Submitted for MD approval.");
  renderFinancials();
}
async function editDebt(id){
  const { data: d } = await supabaseClient.from("debts").select("*").eq("id", id).single();
  if (!d) return;
  const title = prompt("Title", d.title);
  if (title === null) return;
  const amount = Number(prompt("Amount (₦)", d.amount));
  if (!amount) return;
  const note = prompt("Note (optional)", d.note || "");
  if (note === null) return;
  if (isMD()){
    const { error } = await supabaseClient.from("debts")
      .update({title: title, amount: amount, note: note || null}).eq("id", id);
    if (error){ alert("Failed: " + error.message); return; }
    alert("Saved.");
  } else {
    const { error } = await supabaseClient.from("debts").insert({
      member_id: d.member_id, title: title, amount: amount, note: note || null,
      status: "unpaid", created_by: currentMember.full_name,
      created_by_id: currentMember.id,
      approval_status: "pending", replaces_id: id
    });
    if (error){ alert("Failed: " + error.message); return; }
    alert("Edit submitted for MD approval.");
  }
  renderFinancials();
}
async function approveDebt(id){
  const { data: d } = await supabaseClient.from("debts").select("*").eq("id", id).single();
  if (!d) return;
  if (d.replaces_id){
    const { error } = await supabaseClient.from("debts")
      .update({title: d.title, amount: d.amount, note: d.note}).eq("id", d.replaces_id);
    if (error){ alert("Failed: " + error.message); return; }
    await supabaseClient.from("debts").delete().eq("id", id);
  } else {
    const { error } = await supabaseClient.from("debts")
      .update({approval_status:"approved"}).eq("id", id);
    if (error){ alert("Failed: " + error.message); return; }
  }
  alert("Approved. The member can now see it.");
  renderFinancials();
}
async function rejectDebt(id){
  if (!confirm("Reject and delete this submission?")) return;
  await supabaseClient.from("debts").delete().eq("id", id);
  renderFinancials();
}
async function markDebtPaid(id){
  if (!isMD()){ alert("Only the MD can mark debts paid."); return; }
  if (!confirm("Mark this debt as paid?")) return;
  const { error } = await supabaseClient.from("debts")
    .update({status:"paid", paid_at:new Date().toISOString()}).eq("id", id);
  if (error){ alert("Failed: " + error.message); return; }
  renderFinancials();
}
async function deleteDebt(id){
  if (!isMD()){ alert("Only the MD can remove debts."); return; }
  if (!confirm("Remove this debt completely?")) return;
  const { error } = await supabaseClient.from("debts").delete().eq("id", id);
  if (error){ alert("Failed: " + error.message); return; }
  renderFinancials();
}
const SCHEDULE = [
{ key:"sun", day:0, title:"Sunday: Song Learning and Music Tutorials",
start:"17:30", end:"20:30", lateExe:"17:29", lateFloor:"17:32" },
{ key:"mon", day:1, title:"Monday: Drama Rehearsals",
start:"20:00", end:"21:30", lateExe:"19:59", lateFloor:"20:02" },
{ key:"wed", day:3, title:"Wednesday: Personal Development (Not Compulsory)",
start:"20:00", end:"21:00", lateExe:null, lateFloor:null },
{ key:"thu", day:4, title:"Thursday: Song Arrangements",
start:"20:00", end:"21:30", lateExe:"19:59", lateFloor:"20:02" },
{ key:"sat-drama", day:6, title:"Saturday: Drama Rehearsals",
start:"19:00", end:"20:30", lateExe:"19:02", lateFloor:"19:02" },
{ key:"sat-choir", day:6, title:"Saturday: Choir Rehearsals and Sunday Plan",
start:"20:30", end:"21:30", lateExe:"20:32", lateFloor:"20:32" }
];
const YEAR_START = new Date(2027, 0, 10);
function isThirdFriday(date){
  return date.getDay() === 5 && date.getDate() >= 15 && date.getDate() <= 21;
}
function sessionsOn(date){
  const list = SCHEDULE.filter(function(s){ return s.day === date.getDay(); })
    .map(function(s){ return Object.assign({}, s); });
  if (isThirdFriday(date)){
    list.push({ key:"fri-fellowship",
      title:"Third Friday: Compulsory Fellowship Meeting",
      start:"22:30", end:"26:00", lateExe:"22:25", lateFloor:"22:35" });
  }
  return list;
}
function dateKey(date){
  return date.getFullYear() + "-" +
    String(date.getMonth() + 1).padStart(2,"0") + "-" +
    String(date.getDate()).padStart(2,"0");
}
function timeOn(date, hhmm){
  const parts = hhmm.split(":");
  const d = new Date(date);
  d.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
  return d;
}
function fmtTime(hhmm){
  const parts = hhmm.split(":");
  let h = Number(parts[0]) % 24;
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return h + ":" + parts[1] + " " + suffix;
}
function canMarkOthers(){
  return currentMember && (isMD() || hasPosition("GS"));
}
async function renderAttendance(){
  const body = document.getElementById("panel-body-attendance");
  if (!body || !currentMember) return;
  const now = new Date();
  const today = new Date(now); today.setHours(0,0,0,0);
  let html = `<p>Today: <strong style="color:#fff">${now.toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long", year:"numeric"})}</strong><br>Current time: <strong style="color:#fff">${now.toLocaleTimeString("en-GB", {hour:"numeric", minute:"2-digit"})}</strong></p>`;
  if (today < YEAR_START){
    html += `<p style="margin-top:12px">Meetings for the year begin Sunday, 10 January 2027.</p>`;
  }
  const { data: mine } = await supabaseClient.from("attendance").select("*")
    .eq("member_id", currentMember.id)
    .order("session_date", {ascending:false}).limit(30);
  const markedKeys = {};
  (mine || []).forEach(function(a){ markedKeys[a.session_key] = a; });
  const todays = today >= YEAR_START ? sessionsOn(today) : [];
  html += `<h3 style="color:#fff;margin:20px 0 8px">Todays Meeting(s)</h3>`;
  if (!todays.length){
    html += `<p>No meeting today.</p>`;
  } else {
    html += todays.map(function(s){
      const key = dateKey(today) + "-" + s.key;
      const opens = new Date(timeOn(today, s.start).getTime() - 60 * 60000);
      const closes = timeOn(today, s.end);
      const marked = markedKeys[key];
      let action;
      if (marked){
        action = `<p style="color:#b7e332;font-weight:700">✅ Marked present${marked.is_late ? " (Late)" : ""}${marked.approval_status === "pending" ? " - pending MD approval" : ""}</p>`;
      } else if (now < opens){
        action = `<p>Marking opens at ${fmtTime(String(opens.getHours()).padStart(2,"0") + ":" + String(opens.getMinutes()).padStart(2,"0"))}.</p>`;
      } else if (now > closes){
        action = `<p style="color:#ff9aa2">Marking closed for this meeting.</p>`;
      } else {
        action = `<button onclick="markAttendance('${s.key}')">Mark My Attendance</button>`;
      }
      const lateInfo = s.lateExe
        ? "Late after " + fmtTime(currentMember.classification === "EXE" ? s.lateExe : s.lateFloor) + " for you"
        : "No late fee";
      return `<div style="border-top:1px solid rgba(255,255,255,.15);padding:14px 0"><strong style="color:#fff">${esc(s.title)}</strong><br>${fmtTime(s.start)} to ${fmtTime(s.end)} | ${lateInfo}${action}</div>`;
    }).join("");
  }
  html += `<h3 style="color:#fff;margin:24px 0 8px">Upcoming Meetings</h3>`;
  let upcoming = "";
  let shown = 0;
  for (let i = 1; i <= 60 && shown < 12; i++){
    const d = new Date(today.getTime() + i * 86400000);
    if (d < YEAR_START) continue;
    sessionsOn(d).forEach(function(s){
      if (shown >= 12) return;
      upcoming += `<div style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)">${d.toLocaleDateString("en-GB", {weekday:"short", day:"numeric", month:"short"})} | ${esc(s.title)}<br>${fmtTime(s.start)} to ${fmtTime(s.end)}</div>`;
      shown++;
    });
  }
  html += upcoming || `<p>None.</p>`;
  if (canMarkOthers()){
    const { data: members } = await supabaseClient.from("members")
      .select("id,full_name,member_code,classification").eq("status","active")
      .order("full_name", {ascending:true});
    window.attendanceMembers = members || [];
    html += `<h3 style="color:#fff;margin:26px 0 8px">GS / MD: Mark for a Member</h3>
      <label>Member</label><select id="att-member">` +
      (members || []).map(function(m){
        return `<option value="${m.id}">${esc(m.full_name)} (${esc(m.member_code)})</option>`;
      }).join("") + `</select>
      <label>Todays Meeting</label><select id="att-session">` +
      todays.map(function(s){
        return `<option value="${s.key}">${esc(s.title)}</option>`;
      }).join("") + `</select>
      <label style="font-weight:400"><input type="checkbox" id="att-late" style="width:auto;margin-right:8px">This member is late (adds late fee)</label>
      <button onclick="markForMember()">${isMD() ? "Mark Present" : "Submit for MD Approval"}</button>`;
    const { data: pending } = await supabaseClient.from("attendance").select("*")
      .eq("approval_status","pending").order("created_at", {ascending:false});
    const pendingMine = (pending || []).filter(function(a){
      return isMD() || a.created_by_id === currentMember.id;
    });
    if (pendingMine.length){
      const names = {};
      (members || []).forEach(function(m){ names[m.id] = m.full_name; });
      html += `<h3 style="color:#EBD58A;margin:26px 0 8px">⏳ Pending MD Approval (${pendingMine.length})</h3>`;
      html += pendingMine.map(function(a){
        return `<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0"><strong style="color:#fff">${esc(names[a.member_id] || "Member")}</strong><br>${esc(a.session_date)} | ${esc(a.title)}${a.is_late ? ` | <span style="color:#ff9aa2">Late</span>` : " | On time"}${isMD() ? `<button class="save" onclick="approveAttendance('${a.id}')">Approve</button><button class="reject" onclick="rejectAttendance('${a.id}')">Reject</button>` : ""}</div>`;
      }).join("");
    }
  }
  html += `<h3 style="color:#fff;margin:24px 0 8px">My Attendance History</h3>`;
  html += (mine && mine.length) ? mine.map(function(a){
    return `<div style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)">${esc(a.session_date)} | ${esc(a.title)}${a.is_late ? ` | <span style="color:#ff9aa2">Late</span>` : " | On time"}${a.approval_status === "pending" ? ` | <span class="pending">Pending</span>` : ""}</div>`;
  }).join("") : `<p>No attendance marked yet.</p>`;
  body.innerHTML = html;
}
async function saveAttendance(member, session, isLate, approvalStatus){
  const today = new Date(); today.setHours(0,0,0,0);
  const key = dateKey(today) + "-" + session.key;
  const { error } = await supabaseClient.from("attendance").insert({
    member_id: member.id, session_key: key, title: session.title,
    session_date: dateKey(today), is_late: isLate,
    marked_by: currentMember.full_name, created_by_id: currentMember.id,
    approval_status: approvalStatus
  });
  if (error) return error;
  if (isLate && approvalStatus === "approved"){
    await supabaseClient.from("debts").insert({
      member_id: member.id, title: "Late fee: " + session.title,
      amount: member.classification === "EXE" ? 250 : 150,
      note: dateKey(today), created_by: "Attendance System",
      approval_status: "approved"
    });
  }
  return null;
}
async function markAttendance(sessionKey){
  const now = new Date();
  const today = new Date(now); today.setHours(0,0,0,0);
  const session = sessionsOn(today).find(function(s){ return s.key === sessionKey; });
  if (!session) return;
  let isLate = false;
  if (session.lateExe){
    const lateTime = currentMember.classification === "EXE" ? session.lateExe : session.lateFloor;
    isLate = now > timeOn(today, lateTime);
  }
  const feeText = isLate ? " You are late. A late fee of " +
    (currentMember.classification === "EXE" ? "₦250" : "₦150") + " will be added." : "";
  if (!confirm("Mark attendance now, " +
    now.toLocaleTimeString("en-GB", {hour:"numeric", minute:"2-digit"}) + "?" + feeText)) return;
  const error = await saveAttendance(currentMember, session, isLate, "approved");
  if (error){
    alert(error.message.includes("duplicate")
      ? "You have already marked attendance for this meeting."
      : "Failed: " + error.message);
    return;
  }
  alert(isLate ? "Marked present. You were late, late fee added to Financials."
               : "Marked present. On time. ✅");
  renderAttendance();
}
async function markForMember(){
  const memberId = document.getElementById("att-member").value;
  const sessionKey = document.getElementById("att-session").value;
  const isLate = document.getElementById("att-late").checked;
  const member = (window.attendanceMembers || []).find(function(m){ return m.id === memberId; });
  const today = new Date(); today.setHours(0,0,0,0);
  const session = sessionsOn(today).find(function(s){ return s.key === sessionKey; });
  if (!member || !session){ alert("Select a member and a meeting."); return; }
  const error = await saveAttendance(member, session, isLate, isMD() ? "approved" : "pending");
  if (error){
    alert(error.message.includes("duplicate")
      ? "Already marked for this meeting." : "Failed: " + error.message);
    return;
  }
  alert(isMD()
    ? "Marked present for " + member.full_name + (isLate ? " (late, fee added)." : ".")
    : "Submitted for MD approval. Late fee applies only after approval.");
  renderAttendance();
}
async function approveAttendance(id){
  const { data: a } = await supabaseClient.from("attendance").select("*").eq("id", id).single();
  if (!a) return;
  const { error } = await supabaseClient.from("attendance")
    .update({approval_status:"approved"}).eq("id", id);
  if (error){ alert("Failed: " + error.message); return; }
  if (a.is_late){
    const { data: member } = await supabaseClient.from("members")
      .select("classification").eq("id", a.member_id).single();
    await supabaseClient.from("debts").insert({
      member_id: a.member_id, title: "Late fee: " + a.title,
      amount: member && member.classification === "EXE" ? 250 : 150,
      note: a.session_date, created_by: "Attendance System",
      approval_status: "approved"
    });
  }
  alert("Attendance approved.");
  renderAttendance();
}
async function rejectAttendance(id){
  if (!confirm("Reject and delete this attendance submission?")) return;
  await supabaseClient.from("attendance").delete().eq("id", id);
  renderAttendance();
}
let chatWith = null;
let chatMembers = {};
let chatTimer = null;
let voiceRecorder = null;
let voiceChunks = [];
function chatEnter(event){
  if (event.key === "Enter") sendChat();
}
async function renderChat(){
  const body = document.getElementById("panel-body-chat");
  if (!body || !currentMember) return;
  if (!currentMember.chat_username){
    body.innerHTML = `
      <p>Choose your chat username. This is what members will see when you chat.
      Your profile picture will be used.</p>
      <label>Username</label>
      <input id="chat-username" placeholder="e.g. marvie_kings" autocapitalize="none">
      <button onclick="saveChatUsername()">Save Username</button>
      <p class="message" id="chat-username-message"></p>`;
    return;
  }
  const { data: members } = await supabaseClient.from("members")
    .select("id,full_name,chat_username,avatar_url,positions")
    .eq("status","active").order("full_name", {ascending:true});
  chatMembers = {};
  (members || []).forEach(function(m){ chatMembers[m.id] = m; });
  const others = (members || []).filter(function(m){ return m.id !== currentMember.id; });
  body.innerHTML =
    `<p>Signed in to chat as <strong style="color:#fff">@${esc(currentMember.chat_username)}</strong></p>
    <div style="display:flex;gap:8px;overflow-x:auto;padding:12px 0">
    <div onclick="openChat(null)" style="text-align:center;cursor:pointer;min-width:70px">
    <div class="member-initial" style="margin:auto">👥</div>
    <div style="font-size:12px;margin-top:5px">Community</div></div>` +
    others.map(function(m){
      const pic = m.avatar_url
        ? `<img class="member-pic" src="${m.avatar_url}">`
        : `<div class="member-initial">${esc(m.full_name.charAt(0))}</div>`;
      return `<div onclick="openChat('${m.id}')" style="text-align:center;cursor:pointer;min-width:70px">${pic}<div style="font-size:12px;margin-top:5px">@${esc(m.chat_username || m.full_name)}</div></div>`;
    }).join("") + `</div>
    <h3 id="chat-title" style="color:#fff;margin:8px 0"></h3>
    <div id="chat-messages" style="max-height:420px;overflow-y:auto;padding:6px 2px"></div>
    <div style="display:flex;gap:8px;margin-top:12px;align-items:center">
    <label for="chat-file" style="margin:0;font-size:24px;cursor:pointer">📎</label>
    <input type="file" id="chat-file" accept="image/*,audio/*,video/*" style="display:none" onchange="sendChatFile()">
    <button id="voice-button" onclick="toggleVoice()" style="width:auto;margin:0;padding:13px 16px;border-radius:50%">🎤</button>
    <input id="chat-input" placeholder="Type a message..." style="flex:1" onkeydown="chatEnter(event)">
    <button onclick="sendChat()" style="width:auto;margin:0;padding:13px 20px">Send</button>
    </div>
    <p class="message" id="chat-message"></p>`;
  openChat(chatWith);
  clearInterval(chatTimer);
  chatTimer = setInterval(loadChatMessages, 4000);
}
async function saveChatUsername(){
  const username = document.getElementById("chat-username").value.trim()
    .toLowerCase().replace(/[^a-z0-9_]/g, "");
  const msg = document.getElementById("chat-username-message");
  if (username.length < 3){
    msg.textContent = "Username must be at least 3 characters (letters, numbers, underscore).";
    msg.className = "message error";
    return;
  }
  const { error } = await supabaseClient.from("members")
    .update({chat_username: username}).eq("id", currentMember.id);
  if (error){
    msg.textContent = error.message.includes("duplicate")
      ? "That username is taken. Try another." : "Failed: " + error.message;
    msg.className = "message error";
    return;
  }
  currentMember.chat_username = username;
  renderChat();
}
function openChat(memberId){
  chatWith = memberId;
  const title = document.getElementById("chat-title");
  if (title){
    const person = chatMembers[memberId] || {};
    title.textContent = memberId
      ? "@" + (person.chat_username || person.full_name || "member")
      : "👥 The TYAGOG Community";
  }
  loadChatMessages();
}
async function loadChatMessages(){
  const box = document.getElementById("chat-messages");
  if (!box || !currentMember) return;
  let query = supabaseClient.from("messages").select("*")
    .order("created_at", {ascending:true}).limit(200);
  if (chatWith){
    query = query.or(
      "and(sender_id.eq." + currentMember.id + ",recipient_id.eq." + chatWith + ")," +
      "and(sender_id.eq." + chatWith + ",recipient_id.eq." + currentMember.id + ")"
    );
  } else {
    query = query.is("recipient_id", null);
  }
  const { data } = await query;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.innerHTML = (data && data.length) ? data.map(function(m){
    const sender = chatMembers[m.sender_id] || {};
    const mine = m.sender_id === currentMember.id;
    const time = new Date(m.created_at).toLocaleTimeString("en-GB",
      {hour:"numeric", minute:"2-digit"});
    let media = "";
    if (m.media_url && m.media_type === "image"){
      media = `<img src="${m.media_url}" style="width:100%;border-radius:12px;margin-top:6px">`;
    } else if (m.media_url && m.media_type === "audio"){
      media = `<audio controls src="${m.media_url}" style="width:100%;margin-top:6px"></audio>`;
    } else if (m.media_url && m.media_type === "video"){
      media = `<video controls src="${m.media_url}" style="width:100%;border-radius:12px;margin-top:6px"></video>`;
    }
    const pic = sender.avatar_url
      ? `<img class="member-pic" style="width:38px;height:38px;min-width:38px" src="${sender.avatar_url}">`
      : `<div class="member-initial" style="width:38px;height:38px;min-width:38px;font-size:16px">${esc((sender.full_name || "?").charAt(0))}</div>`;
    return `<div style="display:flex;gap:8px;margin:10px 0;${mine ? "flex-direction:row-reverse" : ""}">${pic}<div style="background:${mine ? "#2a3f6b" : "#172943"};border-radius:14px;padding:10px 13px;max-width:78%"><div style="font-size:12px;color:#EBD58A;font-weight:700">@${esc(sender.chat_username || sender.full_name || "member")}</div>${m.body ? `<div style="white-space:pre-wrap">${esc(m.body)}</div>` : ""}${media}<div style="font-size:11px;color:#8fa3c8;text-align:right;margin-top:4px">${time}</div></div></div>`;
  }).join("") : `<p>No messages yet. Say hello. 👋</p>`;
  if (nearBottom) box.scrollTop = box.scrollHeight;
}
async function sendChat(){
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  const { error } = await supabaseClient.from("messages").insert({
    sender_id: currentMember.id, recipient_id: chatWith, body: text
  });
  if (error){ alert("Failed: " + error.message); input.value = text; return; }
  loadChatMessages();
}
async function uploadChatMedia(file, mediaType){
  const msg = document.getElementById("chat-message");
  msg.textContent = "Sending..."; msg.className = "message";
  const ext = (file.name || "voice.webm").split(".").pop();
  const path = currentMember.id + "-" + Date.now() + "." + ext;
  const { error: uploadError } = await supabaseClient.storage
    .from("chat-media").upload(path, file);
  if (uploadError){
    msg.textContent = "Upload failed: " + uploadError.message;
    msg.className = "message error";
    return;
  }
  const url = supabaseClient.storage.from("chat-media")
    .getPublicUrl(path).data.publicUrl;
  const { error } = await supabaseClient.from("messages").insert({
    sender_id: currentMember.id, recipient_id: chatWith, body: null,
    media_url: url, media_type: mediaType
  });
  if (error){
    msg.textContent = "Failed: " + error.message;
    msg.className = "message error";
    return;
  }
  msg.textContent = "";
  loadChatMessages();
}
async function sendChatFile(){
  const input = document.getElementById("chat-file");
  const file = input.files[0];
  if (!file) return;
  const type = file.type.startsWith("image") ? "image"
    : file.type.startsWith("audio") ? "audio" : "video";
  await uploadChatMedia(file, type);
  input.value = "";
}
async function toggleVoice(){
  const button = document.getElementById("voice-button");
  if (voiceRecorder && voiceRecorder.state === "recording"){
    voiceRecorder.stop();
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    voiceChunks = [];
    voiceRecorder = new MediaRecorder(stream);
    voiceRecorder.ondataavailable = function(e){
      if (e.data.size) voiceChunks.push(e.data);
    };
    voiceRecorder.onstop = async function(){
      stream.getTracks().forEach(function(t){ t.stop(); });
      button.textContent = "🎤";
      const blob = new Blob(voiceChunks, {type: voiceRecorder.mimeType});
      const file = new File([blob], "voice.webm", {type: blob.type});
      await uploadChatMedia(file, "audio");
    };
    voiceRecorder.start();
    button.textContent = "⏹️";
  } catch (e) {
    alert("Microphone not available: " + e.message);
  }
}
document.getElementById("login-form").addEventListener("submit", async function(event){
  event.preventDefault();
  const button = document.getElementById("login-button");
  const message = document.getElementById("login-message");
  const code = document.getElementById("member-code").value.trim().toUpperCase();
  const password = document.getElementById("password").value;
  button.disabled = true;
  button.textContent = "Signing In...";
  message.textContent = "";
  const { data: lookup } = await supabaseClient
    .rpc("get_email_for_member_code", {code: code});
  if (!lookup){
    message.textContent = "Member code not found.";
    message.className = "message error";
    button.disabled = false;
    button.textContent = "Sign In";
    return;
  }
  const { data, error } = await supabaseClient.auth
    .signInWithPassword({email: lookup, password: password});
  if (error){
    message.textContent = "Incorrect password.";
    message.className = "message error";
    button.disabled = false;
    button.textContent = "Sign In";
    return;
  }
  const { data: member } = await supabaseClient.from("members").select("*")
    .eq("auth_user_id", data.user.id).single();
  if (!member){
    message.textContent = "Account not approved yet.";
    message.className = "message error";
    button.disabled = false;
    button.textContent = "Sign In";
    return;
  }
  showDashboard(member);
});
document.getElementById("avatar-button").addEventListener("click", async function(){
  const file = document.getElementById("avatar-file").files[0];
  const msg = document.getElementById("avatar-message");
  if (!file){
    msg.textContent = "Choose a picture first.";
    msg.className = "message error";
    return;
  }
  msg.textContent = "Uploading..."; msg.className = "message";
  const path = currentMember.id + "-" + Date.now() + "." + file.name.split(".").pop();
  const { error: uploadError } = await supabaseClient.storage
    .from("avatars").upload(path, file, {upsert:true});
  if (uploadError){
    msg.textContent = "Upload failed: " + uploadError.message;
    msg.className = "message error";
    return;
  }
  const { data } = supabaseClient.storage.from("avatars").getPublicUrl(path);
  const { error } = await supabaseClient.from("members")
    .update({avatar_url: data.publicUrl}).eq("id", currentMember.id);
  if (error){
    msg.textContent = "Save failed: " + error.message;
    msg.className = "message error";
    return;
  }
  const img = document.getElementById("avatar");
  img.src = data.publicUrl;
  img.classList.remove("hidden");
  msg.textContent = "Profile picture saved.";
  msg.className = "message success";
  if (isLeader()) loadMembers();
});
document.getElementById("logout-button").addEventListener("click", async function(){
  await supabaseClient.auth.signOut();
  location.reload();
});
(async function(){
  const { data } = await supabaseClient.auth.getSession();
  if (data.session){
    const { data: member } = await supabaseClient.from("members").select("*")
      .eq("auth_user_id", data.session.user.id).single();
    if (member) showDashboard(member);
  }
})();
let permVoiceRecorder = null;
let permVoiceChunks = [];
let permVoiceBlob = null;
let permMembers = [];
const originalRenderAttendance = renderAttendance;
renderAttendance = async function(){
  await originalRenderAttendance();
  injectPermissionUI();
};
const originalSaveAttendance = saveAttendance;
saveAttendance = async function(member, session, isLate, approvalStatus){
  if (isLate && approvalStatus === "approved"){
    const today = new Date(); today.setHours(0,0,0,0);
    const key = dateKey(today) + "-" + session.key;
    const { data } = await supabaseClient.from("permissions").select("*")
      .eq("member_id", member.id).eq("meeting_key", key)
      .eq("permission_type", "late").eq("status", "approved");
    if (data && data.length){
      const result = await originalSaveAttendance(member, session, false, approvalStatus);
      if (!result) alert("Your late permission was approved, so no late fee.");
      return result;
    }
  }
  return originalSaveAttendance(member, session, isLate, approvalStatus);
};
async function injectPermissionUI(){
  const body = document.getElementById("panel-body-attendance");
  if (!body || !currentMember) return;
  const now = new Date();
  const today = new Date(now); today.setHours(0,0,0,0);
  const todays = sessionsOn(today);
  const { data: members } = await supabaseClient.from("members")
    .select("id,full_name,positions,phone,email,classification")
    .eq("status","active").order("full_name", {ascending:true});
  permMembers = members || [];
  const canSubmitForOthers = hasPosition("GS") || isMD();
  const nameOptions = permMembers.map(function(m){
    const sel = m.id === currentMember.id ? " selected" : "";
    return `<option value="${m.id}"${sel}>${esc(m.full_name)}</option>`;
  }).join("");
  const meetingOptions = todays.map(function(s){
    return `<option value="${s.key}">${esc(s.title)}</option>`;
  }).join("");
  let html = `<div id="permission-box" style="margin:20px 0">`;
  if (todays.length){
    html += `<button onclick="togglePermissionForm()">🙏 Seek Permission</button>
    <div id="permission-form" style="display:none">
    <label>Full Name</label>
    <select id="perm-member" ${canSubmitForOthers ? "" : "disabled"} onchange="fillPermissionMember()">${nameOptions}</select>
    ${canSubmitForOthers ? "<p>As GS/MD, you may submit for another member.</p>" : ""}
    <label>Date</label>
    <input id="perm-date" value="${now.toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long", year:"numeric"})}" disabled>
    <label>Time</label>
    <input id="perm-time" value="${now.toLocaleTimeString("en-GB", {hour:"numeric", minute:"2-digit"})}" disabled>
    <label>Position</label>
    <input id="perm-position" disabled>
    <label>Meeting</label>
    <select id="perm-meeting">${meetingOptions}</select>
    <label>Permission For</label>
    <select id="perm-type">
    <option value="absence">Absence</option>
    <option value="late">Late Arrival</option>
    </select>
    <label>Details</label>
    <textarea id="perm-details" rows="4" placeholder="Why will you be absent or late?"></textarea>
    <button type="button" id="perm-voice-button" onclick="togglePermVoice()">🎤 Record Voice Note Instead</button>
    <p class="message" id="perm-voice-status"></p>
    <label>Photograph (compulsory)</label>
    <input type="file" id="perm-photo" accept="image/*" capture="environment">
    <label>Phone Number</label>
    <input id="perm-phone">
    <label>Email Address</label>
    <input id="perm-email" type="email">
    <button onclick="submitPermission()">Submit to MD</button>
    <p class="message" id="perm-message"></p>
    </div>`;
  } else {
    html += `<p>Seek Permission appears on meeting days.</p>`;
  }
  html += `<div id="perm-md-queue"></div><div id="perm-my-list"></div></div>`;
  body.insertAdjacentHTML("afterbegin", html);
  if (todays.length) fillPermissionMember();
  loadPermissionLists();
}
function togglePermissionForm(){
  const form = document.getElementById("permission-form");
  form.style.display = form.style.display === "none" ? "block" : "none";
}
function fillPermissionMember(){
  const id = document.getElementById("perm-member").value;
  const m = permMembers.find(function(x){ return x.id === id; }) || currentMember;
  document.getElementById("perm-position").value =
    (m.positions || []).join(", ") || "Floor Member";
  document.getElementById("perm-phone").value = m.phone || "";
  document.getElementById("perm-email").value = m.email || "";
}
async function togglePermVoice(){
  const button = document.getElementById("perm-voice-button");
  const status = document.getElementById("perm-voice-status");
  if (permVoiceRecorder && permVoiceRecorder.state === "recording"){
    permVoiceRecorder.stop();
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    permVoiceChunks = [];
    permVoiceBlob = null;
    permVoiceRecorder = new MediaRecorder(stream);
    permVoiceRecorder.ondataavailable = function(e){
      if (e.data.size) permVoiceChunks.push(e.data);
    };
    permVoiceRecorder.onstop = function(){
      stream.getTracks().forEach(function(t){ t.stop(); });
      permVoiceBlob = new Blob(permVoiceChunks, {type: permVoiceRecorder.mimeType});
      button.textContent = "🎤 Record Voice Note Again";
      status.textContent = "Voice note recorded. ✅";
      status.className = "message success";
    };
    permVoiceRecorder.start();
    button.textContent = "⏹️ Stop Recording";
    status.textContent = "Recording...";
    status.className = "message";
  } catch (e) {
    alert("Microphone not available: " + e.message);
  }
}
async function submitPermission(){
  const msg = document.getElementById("perm-message");
  const memberId = document.getElementById("perm-member").value;
  const member = permMembers.find(function(m){ return m.id === memberId; });
  const meetingKeyPart = document.getElementById("perm-meeting").value;
  const type = document.getElementById("perm-type").value;
  const details = document.getElementById("perm-details").value.trim();
  const photo = document.getElementById("perm-photo").files[0];
  const phone = document.getElementById("perm-phone").value.trim();
  const email = document.getElementById("perm-email").value.trim();
  if (!photo){
    msg.textContent = "A photograph is compulsory.";
    msg.className = "message error";
    return;
  }
  if (!details && !permVoiceBlob){
    msg.textContent = "Write the details or record a voice note.";
    msg.className = "message error";
    return;
  }
  msg.textContent = "Submitting..."; msg.className = "message";
  const today = new Date(); today.setHours(0,0,0,0);
  const session = sessionsOn(today).find(function(s){ return s.key === meetingKeyPart; });
  const photoPath = memberId + "-" + Date.now() + "." + photo.name.split(".").pop();
  const { error: photoError } = await supabaseClient.storage
    .from("permission-photos").upload(photoPath, photo);
  if (photoError){
    msg.textContent = "Photo upload failed: " + photoError.message;
    msg.className = "message error";
    return;
  }
  const photoUrl = supabaseClient.storage.from("permission-photos")
    .getPublicUrl(photoPath).data.publicUrl;
  let voiceUrl = null;
  if (permVoiceBlob){
    const voicePath = memberId + "-voice-" + Date.now() + ".webm";
    const { error: voiceError } = await supabaseClient.storage
      .from("permission-photos").upload(voicePath, permVoiceBlob);
    if (voiceError){
      msg.textContent = "Voice upload failed: " + voiceError.message;
      msg.className = "message error";
      return;
    }
    voiceUrl = supabaseClient.storage.from("permission-photos")
      .getPublicUrl(voicePath).data.publicUrl;
  }
  const { error } = await supabaseClient.from("permissions").insert({
    member_id: memberId,
    submitted_by_id: currentMember.id,
    submitted_by_name: currentMember.full_name,
    meeting_key: dateKey(today) + "-" + meetingKeyPart,
    meeting_title: session ? session.title : meetingKeyPart,
    meeting_date: dateKey(today),
    positions: (member.positions || []).join(", ") || "Floor Member",
    permission_type: type,
    details: details || null,
    voice_url: voiceUrl,
    photo_url: photoUrl,
    phone: phone,
    email: email,
    status: "pending"
  });
  if (error){
    msg.textContent = "Failed: " + error.message;
    msg.className = "message error";
    return;
  }
  msg.textContent = "Submitted to the MD. You will see the decision here.";
  msg.className = "message success";
  permVoiceBlob = null;
  loadPermissionLists();
}
function permissionCard(p, showName){
  const member = permMembers.find(function(m){ return m.id === p.member_id; });
  const when = new Date(p.requested_at).toLocaleString("en-GB",
    {day:"numeric", month:"long", hour:"numeric", minute:"2-digit"});
  const statusColor = p.status === "approved" ? "#b7e332"
    : p.status === "disapproved" ? "#ff9aa2" : "#EBD58A";
  return `<div style="border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:14px;margin:12px 0">
    ${showName ? `<strong style="color:#fff">${esc(member ? member.full_name : "Member")}</strong><br>` : ""}
    <strong style="color:${statusColor}">${esc(p.status.toUpperCase())}</strong> |
    ${p.permission_type === "absence" ? "Absence" : "Late Arrival"}<br>
    ${esc(p.meeting_title)}<br>
    <span style="font-size:13px;color:#8fa3c8">Requested ${when} | ${esc(p.positions)} | Submitted by ${esc(p.submitted_by_name)}</span>
    ${p.details ? `<div style="white-space:pre-wrap;margin-top:8px">${esc(p.details)}</div>` : ""}
    ${p.voice_url ? `<audio controls src="${p.voice_url}" style="width:100%;margin-top:8px"></audio>` : ""}
    ${p.photo_url ? `<img src="${p.photo_url}" style="width:100%;border-radius:12px;margin-top:8px">` : ""}
    <div style="font-size:13px;margin-top:8px">${esc(p.phone)} | ${esc(p.email)}</div>
    ${p.md_message ? `<div style="margin-top:10px;border-top:1px solid rgba(255,255,255,.15);padding-top:8px"><strong style="color:#EBD58A">MD:</strong> ${esc(p.md_message)}</div>` : ""}
  </div>`;
}
async function loadPermissionLists(){
  const myBox = document.getElementById("perm-my-list");
  const mdBox = document.getElementById("perm-md-queue");
  if (!myBox || !currentMember) return;
  const { data: mine } = await supabaseClient.from("permissions").select("*")
    .eq("member_id", currentMember.id)
    .order("created_at", {ascending:false}).limit(20);
  myBox.innerHTML = `<h3 style="color:#fff;margin:24px 0 8px">My Permissions</h3>` +
    ((mine && mine.length)
      ? mine.map(function(p){ return permissionCard(p, false); }).join("")
      : `<p>No permission requests yet.</p>`);
  if (!isMD() || !mdBox) return;
  const { data: pending } = await supabaseClient.from("permissions").select("*")
    .eq("status", "pending").order("created_at", {ascending:true});
  mdBox.innerHTML = `<h3 style="color:#EBD58A;margin:24px 0 8px">⏳ Permission Requests for MD (${(pending || []).length})</h3>` +
    ((pending && pending.length) ? pending.map(function(p){
      return permissionCard(p, true) +
        `<label>Message to Member</label>
        <textarea id="perm-md-message-${p.id}" rows="2" placeholder="Your message..."></textarea>
        <button class="save" onclick="decidePermission('${p.id}','approved')">Approve</button>
        <button class="reject" onclick="decidePermission('${p.id}','disapproved')">Disapprove</button>`;
    }).join("") : `<p>No pending permission requests.</p>`);
}
async function decidePermission(id, decision){
  if (!isMD()){ alert("Only the MD can decide permissions."); return; }
  const message = document.getElementById("perm-md-message-" + id).value.trim();
  if (!message){ alert("Write a message to the member first."); return; }
  const { data: p } = await supabaseClient.from("permissions")
    .select("*").eq("id", id).single();
  if (!p) return;
  const { error } = await supabaseClient.from("permissions").update({
    status: decision, md_message: message,
    decided_at: new Date().toISOString()
  }).eq("id", id);
  if (error){ alert("Failed: " + error.message); return; }
  if (decision === "disapproved" && p.permission_type === "absence"){
    const member = permMembers.find(function(m){ return m.id === p.member_id; });
    const fine = member && member.classification === "EXE" ? 500 : 250;
    await supabaseClient.from("debts").insert({
      member_id: p.member_id,
      title: "Absence fine: " + p.meeting_title,
      amount: fine, note: p.meeting_date,
      created_by: "Permission System", approval_status: "approved"
    });
    alert("Disapproved. Absence fine of ₦" + fine + " added to Financials.");
  } else if (decision === "disapproved" && p.permission_type === "late"){
    alert("Disapproved. If the member arrives late, the late fee will be added.");
  } else {
    alert("Approved. The member will see your message.");
  }
  loadPermissionLists();
}
// ===== Pay Online (Paystack) =====
(function(){
  const s = document.createElement("script");
  s.src = "https://js.paystack.co/v1/inline.js";
  document.head.appendChild(s);
})();
async function payDebt(id){
  const { data: d } = await supabaseClient.from("debts").select("*").eq("id", id).single();
  if (!d) return;
  const bal = Number(d.amount) - Number(d.amount_paid || 0);
  if (bal <= 0){ alert("Already paid."); return; }
  let total = bal < 2500 ? Math.ceil(bal / 0.985) : Math.ceil((bal + 100) / 0.985);
  if (total - bal > 2000) total = bal + 2000;
  const fee = total - bal;
  if (!confirm("Pay " + money(bal) + " + " + money(fee) + " fee = " + money(total) + "?")) return;
  PaystackPop.setup({
    key: "pk_live_3f4b0730f8d6b41e2daf6fe44d84195cb4c4eff9",
    email: currentMember.email || "member@houseoftyagog.com",
    amount: total * 100, currency: "NGN",
    ref: "TYAGOG-" + Date.now(),
    metadata: { member_id: currentMember.id, debt_id: d.id, category: d.category || "Obligations" },
    callback: function(r){
      (async function(){
        await supabaseClient.from("payments").insert({
          member_id: currentMember.id, debt_id: d.id,
          category: d.category || "Obligations",
          amount: bal, fee: fee, reference: r.reference,
          status: "success", channel: "paystack"
        });
        await supabaseClient.from("debts")
          .update({amount_paid: d.amount, status: "paid", paid_at: new Date().toISOString()})
          .eq("id", d.id);
        alert("Payment successful. Thank you! ✅");
        renderFinancials();
      })();
    },
    onClose: function(){}
  }).openIframe();
}
const originalRenderFinancials = renderFinancials;
renderFinancials = async function(){
  await originalRenderFinancials();
  const body = document.getElementById("panel-body-financials");
  if (!body || !currentMember) return;
  const { data: debts } = await supabaseClient.from("debts").select("*")
    .eq("member_id", currentMember.id).eq("status", "unpaid")
    .eq("approval_status", "approved").order("created_at", {ascending:false});
  if (!debts || !debts.length) return;
  const box = document.createElement("div");
  box.innerHTML = `<h3 style="color:#fff;margin:22px 0 8px">💳 Pay Online</h3>` +
    debts.map(function(d){
      const bal = Number(d.amount) - Number(d.amount_paid || 0);
      return `<div style="border-top:1px solid rgba(255,255,255,.15);padding:12px 0"><strong style="color:#fff">${esc(d.title)}</strong> - ${money(bal)}<button onclick="payDebt('${d.id}')">Pay ${money(bal)}</button></div>`;
    }).join("");
  body.appendChild(box);
};
// ===== Confirm Private Payment =====
const prevRenderFinancials2 = renderFinancials;
renderFinancials = async function(){
  await prevRenderFinancials2();
  const body = document.getElementById("panel-body-financials");
  if (!body || !currentMember) return;
  const { data: debts } = await supabaseClient.from("debts").select("*")
    .eq("member_id", currentMember.id).eq("status","unpaid")
    .eq("approval_status","approved");
  const box = document.createElement("div");
  let html = `<h3 style="color:#fff;margin:26px 0 8px">🧾 Paid the FA Privately?</h3>`;
  if (debts && debts.length){
    html += `<label>What did you pay for?</label><select id="claim-debt">` +
      debts.map(function(d){
        return `<option value="${d.id}">${esc(d.title)} - ${money(d.amount)}</option>`;
      }).join("") + `</select>
      <label>Date of Payment</label><input type="date" id="claim-date">
      <label>Amount Paid (₦)</label><input type="number" id="claim-amount" min="1">
      <label>How did you pay?</label><select id="claim-method">
      <option>Bank Transfer</option><option>Cash</option>
      <option>POS</option><option>USSD</option><option>Other</option></select>
      <label>Receipt</label><input type="file" id="claim-receipt" accept="image/*">
      <button onclick="submitClaim()">Submit for FA / MD Approval</button>
      <p class="message" id="claim-message"></p>`;
  } else {
    html += `<p>You have no unpaid debts to confirm.</p>`;
  }
  const { data: mine } = await supabaseClient.from("payment_claims").select("*")
    .eq("member_id", currentMember.id).order("created_at",{ascending:false}).limit(10);
  if (mine && mine.length){
    html += `<h3 style="color:#fff;margin:22px 0 8px">My Payment Confirmations</h3>` +
      mine.map(function(c){
        const col = c.status==="approved" ? "#b7e332" : c.status==="rejected" ? "#ff9aa2" : "#EBD58A";
        return `<div style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,.1)">${money(c.amount)} | ${esc(c.method)} | ${esc(c.paid_on)} | <strong style="color:${col}">${esc(c.status.toUpperCase())}</strong></div>`;
      }).join("");
  }
  if (canManageMoney()){
    const { data: pending } = await supabaseClient.from("payment_claims").select("*")
      .eq("status","pending").order("created_at",{ascending:true});
    if (pending && pending.length){
      const { data: members } = await supabaseClient.from("members")
        .select("id,full_name").eq("status","active");
      const names = {};
      (members||[]).forEach(function(m){ names[m.id]=m.full_name; });
      html += `<h3 style="color:#EBD58A;margin:26px 0 8px">⏳ Payment Confirmations to Approve (${pending.length})</h3>` +
        pending.map(function(c){
          return `<div style="border:1px solid rgba(255,255,255,.15);border-radius:14px;padding:14px;margin:12px 0">
            <strong style="color:#fff">${esc(names[c.member_id]||"Member")}</strong><br>
            ${money(c.amount)} | ${esc(c.method)} | Paid ${esc(c.paid_on)}
            ${c.receipt_url ? `<img src="${c.receipt_url}" style="width:100%;border-radius:12px;margin-top:8px">` : ""}
            <button class="save" onclick="decideClaim('${c.id}','approved')">Approve</button>
            <button class="reject" onclick="decideClaim('${c.id}','rejected')">Reject</button></div>`;
        }).join("");
    }
  }
  box.innerHTML = html;
  body.appendChild(box);
};
async function submitClaim(){
  const msg = document.getElementById("claim-message");
  const debtId = document.getElementById("claim-debt").value;
  const date = document.getElementById("claim-date").value;
  const amount = Number(document.getElementById("claim-amount").value);
  const method = document.getElementById("claim-method").value;
  const file = document.getElementById("claim-receipt").files[0];
  if (!date || !amount || !file){
    msg.textContent = "Fill the date, amount, and attach the receipt.";
    msg.className = "message error"; return;
  }
  msg.textContent = "Submitting..."; msg.className = "message";
  const path = currentMember.id + "-" + Date.now() + "." + file.name.split(".").pop();
  const { error: upErr } = await supabaseClient.storage
    .from("receipts").upload(path, file);
  if (upErr){
    msg.textContent = "Receipt upload failed: " + upErr.message;
    msg.className = "message error"; return;
  }
  const url = supabaseClient.storage.from("receipts").getPublicUrl(path).data.publicUrl;
  const { error } = await supabaseClient.from("payment_claims").insert({
    member_id: currentMember.id, debt_id: debtId, amount: amount,
    paid_on: date, method: method, receipt_url: url, status: "pending"
  });
  if (error){
    msg.textContent = "Failed: " + error.message;
    msg.className = "message error"; return;
  }
  alert("Submitted. The FA or MD will confirm it.");
  renderFinancials();
}
async function decideClaim(id, decision){
  if (!canManageMoney()){ alert("Only the FA and MD can approve."); return; }
  const { data: c } = await supabaseClient.from("payment_claims")
    .select("*").eq("id", id).single();
  if (!c) return;
  await supabaseClient.from("payment_claims")
    .update({status: decision}).eq("id", id);
  if (decision === "approved" && c.debt_id){
    const { data: d } = await supabaseClient.from("debts")
      .select("*").eq("id", c.debt_id).single();
    if (d){
      const paid = Number(d.amount_paid || 0) + Number(c.amount);
      await supabaseClient.from("debts").update({
        amount_paid: paid,
        status: paid >= Number(d.amount) ? "paid" : "unpaid",
        paid_at: paid >= Number(d.amount) ? new Date().toISOString() : null
      }).eq("id", d.id);
      await supabaseClient.from("payments").insert({
        member_id: c.member_id, debt_id: d.id,
        category: d.category || "Obligations", amount: c.amount,
        fee: 0, reference: "CLAIM-" + c.id.slice(0,8),
        status: "success", channel: c.method
      });
    }
  }
  alert(decision === "approved" ? "Approved. Debt updated." : "Rejected.");
  renderFinancials();
}
// ===== TYAGOG Theme: Navy and Gold =====
(function(){
  const style = document.createElement("style");
  style.textContent = `
    body{background:#050d1f !important;color:#e8ecf5 !important;
      font-family:Georgia,'Times New Roman',serif !important;}
    .panel{background:linear-gradient(160deg,#0a1830,#071224) !important;
      border:1px solid rgba(235,213,138,.25) !important;
      border-radius:20px !important;padding:22px !important;
      box-shadow:0 12px 32px rgba(0,0,0,.45) !important;margin-bottom:18px !important;}
    h1,h2,h3{color:#EBD58A !important;letter-spacing:.4px !important;}
    button{background:linear-gradient(180deg,#f0dc9a,#d9bc5f) !important;
      color:#0a1830 !important;font-weight:700 !important;border:none !important;
      border-radius:12px !important;padding:13px 20px !important;
      margin:10px 6px 10px 0 !important;cursor:pointer !important;
      font-family:inherit !important;}
    button.save{background:linear-gradient(180deg,#b7e332,#8fbf1f) !important;}
    button.reject{background:linear-gradient(180deg,#e53935,#b71c1c) !important;color:#fff !important;}
    input,select,textarea{background:#0d1e3a !important;color:#fff !important;
      border:1px solid rgba(235,213,138,.35) !important;border-radius:12px !important;
      padding:13px !important;width:100% !important;box-sizing:border-box !important;
      margin:6px 0 14px !important;font-family:inherit !important;}
    label{color:#EBD58A !important;font-size:13px !important;
      letter-spacing:1px !important;text-transform:uppercase !important;}
    .member-pic{border-radius:50% !important;border:2px solid #EBD58A !important;
      object-fit:cover !important;}
    .member-initial{border-radius:50% !important;background:#0d1e3a !important;
      border:2px solid #EBD58A !important;color:#EBD58A !important;
      display:flex;align-items:center;justify-content:center;font-weight:700;}
    a{color:#EBD58A !important;}
  `;
  document.head.appendChild(style);
})();
// ===== Dashboard Stats + Menu Tiles =====
(function(){
  const style = document.createElement("style");
  style.textContent = `
    #menu-grid{display:grid !important;grid-template-columns:1fr 1fr !important;gap:12px !important;}
    #menu-grid button{background:linear-gradient(160deg,#0d2145,#081630) !important;
      color:#fff !important;border:1px solid rgba(235,213,138,.25) !important;
      border-radius:16px !important;padding:20px 10px !important;margin:0 !important;
      font-size:15px !important;}
    #menu-grid button:active{border-color:#EBD58A !important;}
    .stat-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;}
    .stat-card{background:linear-gradient(160deg,#0d2145,#081630);
      border:1px solid rgba(235,213,138,.25);border-radius:16px;padding:18px;}
    .stat-num{font-size:34px;font-weight:700;color:#fff;line-height:1;}
    .stat-label{color:#8fa3c8;font-size:13px;margin-top:6px;}
    .ring{width:110px;height:110px;border-radius:50%;margin:auto;
      display:flex;align-items:center;justify-content:center;}
    .ring-inner{width:86px;height:86px;border-radius:50%;background:#0a1830;
      display:flex;align-items:center;justify-content:center;
      font-size:24px;font-weight:700;color:#EBD58A;}
  `;
  document.head.appendChild(style);
})();
async function buildDashboardStats(){
  const grid = document.getElementById("menu-grid");
  if (!grid || !currentMember || document.getElementById("dash-stats")) return;
  const box = document.createElement("div");
  box.id = "dash-stats";
  box.className = "panel";
  box.innerHTML = "Loading House numbers...";
  grid.parentNode.insertBefore(box, grid);
  const { data: members } = await supabaseClient.from("members")
    .select("id").eq("status","active");
  const { data: debts } = await supabaseClient.from("debts").select("*")
    .eq("approval_status","approved");
  const totalDebt = (debts||[]).reduce(function(s,d){ return s+Number(d.amount); },0);
  const paidDebt = (debts||[]).reduce(function(s,d){
    return s + (d.status==="paid" ? Number(d.amount) : Number(d.amount_paid||0));
  },0);
  const pct = totalDebt ? Math.round(paidDebt/totalDebt*100) : 100;
  const monthStart = new Date(); monthStart.setDate(1);
  const { data: pays } = await supabaseClient.from("payments").select("*")
    .eq("status","success").gte("created_at", monthStart.toISOString());
  const collected = (pays||[]).reduce(function(s,p){ return s+Number(p.amount); },0);
  const { data: att } = await supabaseClient.from("attendance").select("session_key")
    .gte("session_date", monthStart.toISOString().slice(0,10));
  const meetings = new Set((att||[]).map(function(a){ return a.session_key; })).size;
  box.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr auto;gap:16px;align-items:center">
      <div><div class="stat-num">${(members||[]).length}</div>
      <div class="stat-label">Active Members of the House</div></div>
      <div><div class="ring" style="background:conic-gradient(#EBD58A ${pct*3.6}deg, rgba(255,255,255,.12) 0deg)">
      <div class="ring-inner">${pct}%</div></div>
      <div class="stat-label" style="text-align:center">Debts Cleared</div></div>
    </div>
    <div class="stat-row">
      <div class="stat-card"><div class="stat-num">${meetings}</div>
      <div class="stat-label">Meetings Held This Month</div></div>
      <div class="stat-card"><div class="stat-num" style="font-size:26px">${money(collected)}</div>
      <div class="stat-label">Collected This Month</div></div>
    </div>`;
}
setInterval(buildDashboardStats, 1500);
// ===== Dashboard Stats Fix =====
async function buildStats2(){
  const grid = document.getElementById("menu-grid");
  if (!grid || !currentMember) return;
  if (document.getElementById("dash-stats2")) return;
  const box = document.createElement("div");
  box.id = "dash-stats2";
  box.className = "panel";
  box.innerHTML = "Loading House numbers...";
  grid.parentNode.insertBefore(box, grid);
  try {
    const m = await supabaseClient.from("members").select("id").eq("status","active");
    const d = await supabaseClient.from("debts").select("*").eq("approval_status","approved");
    const debts = d.data || [];
    const totalDebt = debts.reduce(function(s,x){ return s+Number(x.amount); },0);
    const paidDebt = debts.reduce(function(s,x){
      return s + (x.status==="paid" ? Number(x.amount) : Number(x.amount_paid||0));
    },0);
    const pct = totalDebt ? Math.round(paidDebt/totalDebt*100) : 100;
    const monthStart = new Date(); monthStart.setDate(1);
    const p = await supabaseClient.from("payments").select("*")
      .eq("status","success").gte("created_at", monthStart.toISOString());
    const collected = (p.data||[]).reduce(function(s,x){ return s+Number(x.amount); },0);
    const a = await supabaseClient.from("attendance").select("session_key")
      .gte("session_date", monthStart.toISOString().slice(0,10));
    const meetings = new Set((a.data||[]).map(function(x){ return x.session_key; })).size;
    box.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr auto;gap:16px;align-items:center">
        <div><div class="stat-num">${(m.data||[]).length}</div>
        <div class="stat-label">Active Members of the House</div></div>
        <div><div class="ring" style="background:conic-gradient(#EBD58A ${pct*3.6}deg, rgba(255,255,255,.12) 0deg)">
        <div class="ring-inner">${pct}%</div></div>
        <div class="stat-label" style="text-align:center">Debts Cleared</div></div>
      </div>
      <div class="stat-row">
        <div class="stat-card"><div class="stat-num">${meetings}</div>
        <div class="stat-label">Meetings Held This Month</div></div>
        <div class="stat-card"><div class="stat-num" style="font-size:26px">${money(collected)}</div>
        <div class="stat-label">Collected This Month</div></div>
      </div>`;
  } catch(e){
    box.innerHTML = "Stats error: " + e.message;
  }
}
setInterval(buildStats2, 1500);
// ===== Stats Diagnostic 2 =====
setTimeout(function(){
  const grid = document.getElementById("menu-grid");
  const box = document.createElement("div");
  box.className = "panel";
  box.innerHTML = "TEST CARD 2: menu found = " + !!grid;
  if (grid) grid.parentNode.insertBefore(box, grid);
  else document.body.appendChild(box);
}, 3000);
// ===== Dashboard Stats Final =====
async function buildStats3(){
  const grid = document.getElementById("menu-grid");
  if (!grid || !currentMember) return;
  if (document.getElementById("dash-stats3")) return;
  const box = document.createElement("div");
  box.id = "dash-stats3";
  box.style.cssText = "background:linear-gradient(160deg,#0a1830,#071224);border:1px solid rgba(235,213,138,.25);border-radius:20px;padding:22px;margin-bottom:18px;box-shadow:0 12px 32px rgba(0,0,0,.45)";
  box.innerHTML = "Loading House numbers...";
  grid.parentNode.insertBefore(box, grid);
  const m = await supabaseClient.from("members").select("id").eq("status","active");
  const d = await supabaseClient.from("debts").select("*").eq("approval_status","approved");
  const debts = d.data || [];
  const totalDebt = debts.reduce(function(s,x){ return s+Number(x.amount); },0);
  const paidDebt = debts.reduce(function(s,x){
    return s + (x.status==="paid" ? Number(x.amount) : Number(x.amount_paid||0));
  },0);
  const pct = totalDebt ? Math.round(paidDebt/totalDebt*100) : 100;
  const monthStart = new Date(); monthStart.setDate(1);
  const p = await supabaseClient.from("payments").select("*")
    .eq("status","success").gte("created_at", monthStart.toISOString());
  const collected = (p.data||[]).reduce(function(s,x){ return s+Number(x.amount); },0);
  const a = await supabaseClient.from("attendance").select("session_key")
    .gte("session_date", monthStart.toISOString().slice(0,10));
  const meetings = new Set((a.data||[]).map(function(x){ return x.session_key; })).size;
  box.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr auto;gap:16px;align-items:center">
      <div><div class="stat-num">${(m.data||[]).length}</div>
      <div class="stat-label">Active Members of the House</div></div>
      <div><div class="ring" style="background:conic-gradient(#EBD58A ${pct*3.6}deg, rgba(255,255,255,.12) 0deg)">
      <div class="ring-inner">${pct}%</div></div>
      <div class="stat-label" style="text-align:center">Debts Cleared</div></div>
    </div>
    <div class="stat-row">
      <div class="stat-card"><div class="stat-num">${meetings}</div>
      <div class="stat-label">Meetings Held This Month</div></div>
      <div class="stat-card"><div class="stat-num" style="font-size:26px">${money(collected)}</div>
      <div class="stat-label">Collected This Month</div></div>
    </div>`;
}
setInterval(buildStats3, 1500);
// ===== Dashboard Stats Corrected =====
buildStats3 = async function(){
  const box = document.getElementById("dash-stats3");
  if (!box || !currentMember || box.innerHTML) return;
  box.innerHTML = "Loading House numbers...";
  const m = await supabaseClient.from("members").select("id").eq("status","active");
  const d = await supabaseClient.from("debts").select("*").eq("approval_status","approved");
  const debts = d.data || [];
  const totalDebt = debts.reduce(function(s,x){ return s+Number(x.amount); },0);
  const paidDebt = debts.reduce(function(s,x){
    return s + (x.status==="paid" ? Number(x.amount) : Number(x.amount_paid||0));
  },0);
  const pct = totalDebt ? Math.round(paidDebt/totalDebt*100) : 100;
  const monthStart = new Date(); monthStart.setDate(1);
  const p = await supabaseClient.from("payments").select("*")
    .eq("status","success").gte("created_at", monthStart.toISOString());
  const collected = (p.data||[]).reduce(function(s,x){ return s+Number(x.amount); },0);
  const a = await supabaseClient.from("attendance").select("session_key")
    .gte("session_date", monthStart.toISOString().slice(0,10));
  const meetings = new Set((a.data||[]).map(function(x){ return x.session_key; })).size;
  box.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr auto;gap:16px;align-items:center">
      <div><div class="stat-num">${(m.data||[]).length}</div>
      <div class="stat-label">Active Members of the House</div></div>
      <div><div class="ring" style="background:conic-gradient(#EBD58A ${pct*3.6}deg, rgba(255,255,255,.12) 0deg)">
      <div class="ring-inner">${pct}%</div></div>
      <div class="stat-label" style="text-align:center">Debts Cleared</div></div>
    </div>
    <div class="stat-row">
      <div class="stat-card"><div class="stat-num">${meetings}</div>
      <div class="stat-label">Meetings Held This Month</div></div>
      <div class="stat-card"><div class="stat-num" style="font-size:26px">${money(collected)}</div>
      <div class="stat-label">Collected This Month</div></div>
    </div>`;
};
setInterval(buildStats3, 1500);
// ===== Sidebar Shell =====
(function(){
  const css = document.createElement("style");
  css.textContent = `
  body{padding:0}
  .wrap{max-width:none}
  #dashboard{padding:22px 16px 60px 104px;max-width:760px;margin:auto}
  #sidebar{position:fixed;left:0;top:0;bottom:0;width:88px;background:linear-gradient(180deg,#0d2145,#050d1f);
    border-right:1px solid rgba(212,175,55,.35);display:flex;flex-direction:column;align-items:center;
    padding:16px 6px;gap:6px;overflow-y:auto;z-index:50}
  .nav-item{width:100%;text-align:center;padding:10px 2px;border-radius:14px;cursor:pointer;color:#dbe4f3}
  .nav-item span{display:block;font-size:22px;margin-bottom:3px}
  .nav-item small{font-size:10px;font-weight:700;letter-spacing:.04em}
  .nav-item.active{background:rgba(212,175,55,.18);color:#EBD58A}
  .page{display:none}
  .page.active{display:block}
  .page .panel{display:block}
  #menu-grid{display:none}
  .sub-nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
  .sub-nav button{width:auto;margin:0;padding:10px 16px;font-size:12px}
  `;
  document.head.appendChild(css);
})();

const NAV = [
  ["home","🏠","Dashboard"],
  ["members","👥","Members"],
  ["financials","💰","Financials"],
  ["data","🗂️","Data"],
  ["attendance","✅","Attendance"],
  ["files","📁","Files"],
  ["gallery","🖼️","Gallery"],
  ["chat","💬","Chat"],
  ["departments","🎭","Depts"],
  ["growth","🌱","Growth"],
  ["profile","🪪","Profile"]
];

function showPage(name){
  document.querySelectorAll(".page").forEach(function(p){ p.classList.remove("active"); });
  document.querySelectorAll(".nav-item").forEach(function(n){
    n.classList.toggle("active", n.dataset.page === name);
  });
  const page = document.getElementById("page-" + name);
  if (page) page.classList.add("active");
  window.scrollTo({top:0, behavior:"smooth"});
  if (name === "financials") renderFinancials();
  if (name === "attendance") renderAttendance();
  if (name === "chat") renderChat();
  if (name === "members" && typeof renderMemberCards === "function") renderMemberCards();
}

function buildShell(){
  if (document.getElementById("sidebar")) return;
  const dash = document.getElementById("dashboard");
  const sidebar = document.createElement("div");
  sidebar.id = "sidebar";
  sidebar.innerHTML = NAV.map(function(n){
    return `<div class="nav-item" data-page="${n[0]}" onclick="showPage('${n[0]}')"><span>${n[1]}</span><small>${n[2]}</small></div>`;
  }).join("");
  document.body.appendChild(sidebar);

  function makePage(id){
    const d = document.createElement("div");
    d.className = "page"; d.id = "page-" + id;
    dash.appendChild(d);
    return d;
  }
  const home = makePage("home");
  home.appendChild(dash.querySelector(".card"));
  home.appendChild(document.getElementById("dash-stats3"));
  const warnings = document.getElementById("my-warnings");
  if (warnings) home.appendChild(warnings);

  const members = makePage("members");
  members.appendChild(document.getElementById("members-card"));
  members.appendChild(document.getElementById("birthdays-card"));
  document.getElementById("members-card").classList.remove("hidden");
  document.getElementById("birthdays-card").classList.remove("hidden");

  const fin = makePage("financials");
  fin.appendChild(document.getElementById("panel-financials"));

  const data = makePage("data");
  data.innerHTML = `<div class="sub-nav">
    <button onclick="showPanel('announcements')">Announcements</button>
    <button onclick="showPanel('events')">Events</button>
    <button onclick="showPanel('constitution')">Constitution</button>
    <button onclick="showPanel('minutes')">Minutes</button>
    <button onclick="showPanel('blogger')">Blogger</button></div>`;
  ["announcements","events","constitution","minutes","blogger"].forEach(function(n){
    const p = document.getElementById("panel-" + n);
    if (p){ p.style.display = "none"; data.appendChild(p); }
  });

  const att = makePage("attendance");
  att.appendChild(document.getElementById("panel-attendance"));

  ["files","gallery","departments","growth"].forEach(function(n){
    const p = makePage(n);
    p.innerHTML = `<div class="card"><h2>${n}</h2><p class="message" style="text-align:left">Coming soon. We build this next.</p></div>`;
  });

  const chat = makePage("chat");
  chat.appendChild(document.getElementById("panel-chat"));

  const profile = makePage("profile");
  document.querySelectorAll("#dashboard > .card").forEach(function(c){ profile.appendChild(c); });
  const apps = document.getElementById("applications-card");
  if (apps) profile.appendChild(apps);

  showPage("home");
}

const prevBuildMenuShell = buildMenu;
buildMenu = function(){
  prevBuildMenuShell();
  buildShell();
};
// ===== Asovex Clean Design =====
(function(){
  const css = document.createElement("style");
  css.textContent = `
  body{background:#040b1a}
  #dashboard{padding:24px 18px 60px 196px;max-width:860px}
  #sidebar{width:178px;background:#050e20;border-right:1px solid rgba(143,163,200,.16);
    align-items:stretch;padding:22px 14px;gap:4px}
  #sidebar-logo{display:flex;align-items:center;gap:10px;padding:4px 8px 22px;
    font-family:'Cinzel',serif;font-size:17px;color:#fff}
  #sidebar-logo b{width:34px;height:34px;border-radius:50%;background:rgba(212,175,55,.15);
    border:1px solid rgba(212,175,55,.5);color:#EBD58A;display:flex;align-items:center;
    justify-content:center;font-size:16px}
  .nav-item{display:flex;align-items:center;gap:12px;text-align:left;padding:11px 12px;
    border-radius:10px;color:#aebdd8}
  .nav-item span{display:inline;font-size:18px;margin:0}
  .nav-item small{font-size:14px;font-weight:600}
  .nav-item.active{background:#0d2145;color:#fff}
  .card,.panel,#dash-stats3,.menu-card{background:#071426;border:1px solid rgba(143,163,200,.18);
    border-radius:18px;box-shadow:none}
  .stat-card{background:#071426;border:1px solid rgba(143,163,200,.18)}
  .ring-inner{background:#071426}
  h1,.tagline,.eyebrow{display:none}
  #login-card{max-width:520px;margin:40px auto}
  @media (max-width:560px){
    #sidebar{width:150px;padding:18px 10px}
    #dashboard{padding-left:166px}
    .nav-item small{font-size:12.5px}
    #sidebar-logo{font-size:14px}
  }
  `;
  document.head.appendChild(css);
  const logoTimer = setInterval(function(){
    const bar = document.getElementById("sidebar");
    if (!bar || document.getElementById("sidebar-logo")) return;
    const logo = document.createElement("div");
    logo.id = "sidebar-logo";
    logo.innerHTML = "<b>T</b> TYAGOG";
    bar.prepend(logo);
    clearInterval(logoTimer);
  }, 500);
})();
// ===== Remove old menu tiles =====
(function(){
  const css = document.createElement("style");
  css.textContent = `#menu-grid{display:none !important}`;
  document.head.appendChild(css);
  setInterval(function(){
    document.querySelectorAll("button").forEach(function(b){
      if (b.textContent.includes("BLOGGER PANEL") && !b.closest(".panel")) b.remove();
    });
  }, 800);
})();
// ===== Blue sidebar icons =====
(function(){
  const ICONS = {
    home:"M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
    members:"M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
    financials:"M21 7H5a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h14v2H6v2h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1zm-4 7.5A1.5 1.5 0 1 0 17 11.5a1.5 1.5 0 0 0 0 3z",
    data:"M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z",
    attendance:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
    files:"M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z",
    gallery:"M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z",
    chat:"M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z",
    departments:"M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 12c4.42 0 8 2.24 8 5v3H4v-3c0-2.76 3.58-5 8-5z",
    growth:"M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6h-6z",
    profile:"M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-11 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-4 9c0-2 2.24-3 4-3s4 1 4 3v1H5v-1zm15 1h-6v-2h6v2zm0-4h-6v-2h6v2z"
  };
  const css = document.createElement("style");
  css.textContent = `.nav-item span svg{width:22px;height:22px;fill:#1e9bf0;display:block}`;
  document.head.appendChild(css);
  const t = setInterval(function(){
    const items = document.querySelectorAll(".nav-item");
    if (!items.length) return;
    items.forEach(function(n){
      const path = ICONS[n.dataset.page];
      if (path) n.querySelector("span").innerHTML =
        `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    });
    clearInterval(t);
  }, 500);
})();
// ===== Members Card Gallery =====
let memberCardsData = [];
async function renderMemberCards(){
  const card = document.getElementById("members-card");
  if (!card || !currentMember) return;
  if (!memberCardsData.length){
    const { data } = await supabaseClient.from("members").select("*")
      .eq("status","active").order("full_name",{ascending:true});
    memberCardsData = data || [];
  }
  card.innerHTML = `
    <h2 style="margin-bottom:6px">Members</h2>
    <p style="color:#8fa3c8;font-size:14px">${memberCardsData.length} registered member(s)</p>
    <input id="mc-search" placeholder="Search name or department" style="margin-top:16px" oninput="drawMemberCards()">
    <div class="row" style="margin-top:4px">
      <div><label>Department</label>
      <select id="mc-dept" onchange="drawMemberCards()">
        <option value="">All</option><option>SIN</option><option>DRA</option>
        <option>KEY</option><option>DRM</option><option>CON</option></select></div>
      <div><label>Class</label>
      <select id="mc-class" onchange="drawMemberCards()">
        <option value="">All</option><option value="REG">Regular</option>
        <option value="PRO">Probation</option><option value="EXE">Executive</option></select></div>
    </div>
    <div id="mc-grid" style="display:grid;grid-template-columns:1fr;gap:14px;margin-top:18px"></div>`;
  drawMemberCards();
}
function drawMemberCards(){
  const q = (document.getElementById("mc-search").value || "").toLowerCase();
  const dept = document.getElementById("mc-dept").value;
  const cls = document.getElementById("mc-class").value;
  const list = memberCardsData.filter(function(m){
    return (!q || m.full_name.toLowerCase().includes(q) ||
      (m.department_code||"").toLowerCase().includes(q)) &&
      (!dept || m.department_code === dept) &&
      (!cls || m.classification === cls);
  });
  document.getElementById("mc-grid").innerHTML = list.length ? list.map(function(m){
    const exec = (m.positions||[]).length || m.role === "md" || m.role === "admin";
    const pic = m.avatar_url
      ? `<img src="${m.avatar_url}" style="width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid #D4AF37">`
      : `<div style="width:96px;height:96px;border-radius:50%;border:3px solid #D4AF37;background:#0d2145;display:flex;align-items:center;justify-content:center;font-family:'Cinzel',serif;font-size:36px;color:#EBD58A">${esc(m.full_name.charAt(0))}</div>`;
    const badge = exec
      ? `<div style="position:absolute;right:2px;bottom:4px;width:26px;height:26px;border-radius:50%;background:#1e9bf0;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;border:2px solid #071426">✓</div>` : "";
    const title = (m.positions||[]).length ? m.positions.join(", ") : (m.department_code || "Member");
    const extra = isMD() ? `
      <strong>Code:</strong> ${esc(m.member_code)}<br>
      <strong>Classification:</strong> ${esc(m.classification)}<br>
      <strong>Birthday:</strong> ${esc(birthdayText(m))}<br>
      <strong>Address:</strong> ${esc(m.address)}<br>
      <strong>Joined:</strong> ${esc(m.date_joined)}<br>
      <strong>Skills:</strong> ${esc(m.skills)}<br>
      <strong>Emergency:</strong> ${esc(m.emergency_contact)}<br>
      <strong>Church:</strong> ${esc(m.church_status)}<br>` : "";
    return `<div style="background:#071426;border:1px solid rgba(143,163,200,.18);border-radius:18px;padding:24px 18px;text-align:center">
      <div style="position:relative;width:96px;margin:auto">${pic}${badge}</div>
      <div style="font-size:20px;font-weight:800;margin-top:14px">${esc(m.full_name)}</div>
      <div style="color:#8fa3c8;font-size:14px;margin-top:3px">${esc(title)}${m.department_code ? " · " + esc(m.department_code) : ""}</div>
      <div style="border-top:1px solid rgba(143,163,200,.18);margin:16px 0;padding-top:14px;color:#dbe4f3;font-size:14px;line-height:1.9;word-break:break-word">
        ${esc(m.email)}<br>${esc(m.phone)}
      </div>
      <button onclick="document.getElementById('mc-${m.id}').classList.toggle('hidden')">View</button>
      <div id="mc-${m.id}" class="hidden" style="text-align:left;margin-top:16px;color:#dbe4f3;font-size:14px;line-height:1.9">
        <strong>Gender:</strong> ${esc(m.gender)}<br>
        <strong>Department:</strong> ${esc(m.department_code)}<br>
        ${extra}
        <button onclick="messageMember('${m.id}','${esc(m.full_name)}')">Message</button>
      </div>
    </div>`;
  }).join("") : `<p class="message">No members match.</p>`;
}
function messageMember(id, name){
  alert("Private chat with " + name + " is our next build. The button is ready for it.");
}
// ===== WhatsApp-style Chat =====
let activeChat = null;
let chatPoll = null;

renderChat = async function(){
  const body = document.getElementById("panel-body-chat");
  if (!body || !currentMember) return;
  if (!memberCardsData.length){
    const { data } = await supabaseClient.from("members").select("*")
      .eq("status","active").order("full_name",{ascending:true});
    memberCardsData = data || [];
  }
  const others = memberCardsData.filter(function(m){ return m.id !== currentMember.id; });
  body.innerHTML = `
    <div style="font-size:22px;font-weight:800;color:#fff;margin-bottom:14px">Chats</div>
    <div onclick="openConversation('community',null,'TYAGOG Community')"
      style="display:flex;gap:14px;align-items:center;padding:14px 6px;border-bottom:1px solid rgba(143,163,200,.15);cursor:pointer">
      <div style="width:54px;height:54px;min-width:54px;border-radius:50%;background:#0d2145;border:2px solid #D4AF37;display:flex;align-items:center;justify-content:center;font-family:'Cinzel',serif;color:#EBD58A;font-size:20px">T</div>
      <div><div style="font-weight:800;color:#fff;font-size:16px">TYAGOG Community</div>
      <div style="color:#8fa3c8;font-size:13px">Everyone in the House</div></div>
    </div>` +
    others.map(function(m){
      const pic = m.avatar_url
        ? `<img src="${m.avatar_url}" style="width:54px;height:54px;min-width:54px;border-radius:50%;object-fit:cover">`
        : `<div style="width:54px;height:54px;min-width:54px;border-radius:50%;background:#0d2145;display:flex;align-items:center;justify-content:center;font-family:'Cinzel',serif;color:#EBD58A;font-size:20px">${esc(m.full_name.charAt(0))}</div>`;
      return `<div onclick="openConversation('dm','${m.id}','${esc(m.full_name)}')"
        style="display:flex;gap:14px;align-items:center;padding:14px 6px;border-bottom:1px solid rgba(143,163,200,.15);cursor:pointer">
        ${pic}
        <div><div style="font-weight:800;color:#fff;font-size:16px">${esc(m.full_name)}</div>
        <div style="color:#8fa3c8;font-size:13px">${esc((m.positions||[]).join(", ") || m.department_code || "Member")}</div></div>
      </div>`;
    }).join("");
};

function openConversation(type, id, name){
  activeChat = { type: type, id: id, name: name };
  const body = document.getElementById("panel-body-chat");
  body.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid rgba(143,163,200,.18)">
      <div onclick="closeConversation()" style="font-size:24px;cursor:pointer;color:#EBD58A;padding:0 4px">←</div>
      <div style="font-weight:800;color:#fff;font-size:17px">${esc(name)}</div>
    </div>
    <div id="chat-messages" style="min-height:46vh;max-height:58vh;overflow-y:auto;padding:16px 2px"></div>
    <div style="display:flex;gap:8px;align-items:center">
      <input id="chat-input" placeholder="Message" style="flex:1;border-radius:999px"
        onkeydown="if(event.key==='Enter')sendChatMessage()">
      <button onclick="sendChatMessage()" style="width:52px;height:52px;min-width:52px;border-radius:50%;margin:0;padding:0;font-size:19px">➤</button>
    </div>`;
  loadChatMessages();
  clearInterval(chatPoll);
  chatPoll = setInterval(loadChatMessages, 3000);
}
function closeConversation(){
  activeChat = null;
  clearInterval(chatPoll);
  renderChat();
}
async function loadChatMessages(){
  if (!activeChat) return;
  const box = document.getElementById("chat-messages");
  if (!box) return;
  let rows = [];
  if (activeChat.type === "dm"){
    const { data } = await supabaseClient.from("direct_messages").select("*")
      .or(`and(sender_id.eq.${currentMember.id},receiver_id.eq.${activeChat.id}),and(sender_id.eq.${activeChat.id},receiver_id.eq.${currentMember.id})`)
      .order("created_at",{ascending:true});
    rows = (data || []).map(function(r){
      return { mine: r.sender_id === currentMember.id, name: r.sender_name, text: r.body, at: r.created_at };
    });
  } else {
    const { data } = await supabaseClient.from("chat_messages").select("*")
      .order("created_at",{ascending:true}).limit(200);
    rows = (data || []).map(function(r){
      return { mine: (r.member_id || r.sender_id) === currentMember.id,
        name: r.sender_name || r.full_name || "Member",
        text: r.body || r.message || r.text || "", at: r.created_at };
    });
  }
  box.innerHTML = rows.length ? rows.map(function(r){
    const time = new Date(r.at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
    return `<div style="display:flex;justify-content:${r.mine ? "flex-end" : "flex-start"};margin:6px 0">
      <div style="max-width:78%;padding:10px 14px;border-radius:${r.mine ? "16px 16px 4px 16px" : "16px 16px 16px 4px"};
        background:${r.mine ? "#14532d" : "#0d2145"};color:#fff;font-size:15px;line-height:1.5;word-break:break-word">
        ${!r.mine && activeChat.type === "community" ? `<div style="color:#EBD58A;font-size:12px;font-weight:800;margin-bottom:2px">${esc(r.name)}</div>` : ""}
        ${esc(r.text)}
        <span style="font-size:11px;color:#aebdd8;margin-left:8px">${time}${r.mine ? " ✓✓" : ""}</span>
      </div></div>`;
  }).join("") : `<p class="message">No messages yet. Say hello.</p>`;
  box.scrollTop = box.scrollHeight;
}
async function sendChatMessage(){
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text || !activeChat) return;
  input.value = "";
  if (activeChat.type === "dm"){
    const { error } = await supabaseClient.from("direct_messages").insert({
      sender_id: currentMember.id, receiver_id: activeChat.id,
      sender_name: currentMember.full_name, body: text
    });
    if (error){ alert("Failed: " + error.message); return; }
  } else {
    let res = await supabaseClient.from("chat_messages").insert({
      member_id: currentMember.id, sender_name: currentMember.full_name, body: text
    });
    if (res.error){
      res = await supabaseClient.from("chat_messages").insert({
        sender_id: currentMember.id, sender_name: currentMember.full_name, message: text
      });
    }
    if (res.error){ alert("Failed: " + res.error.message); return; }
  }
  loadChatMessages();
}
messageMember = function(id, name){
  showPage("chat");
  setTimeout(function(){ openConversation("dm", id, name); }, 300);
};
// ===== Cloudinary Upload + Chat Media =====
async function uploadToCloudinary(file){
  const presets = ["tyagog-unsigned", "ml_default"];
  for (const preset of presets){
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", preset);
    form.append("folder", "tyagog");
    const res = await fetch("https://api.cloudinary.com/v1_1/diakbcw8q/auto/upload",
      { method: "POST", body: form });
    const data = await res.json();
    if (data.secure_url) return data;
  }
  throw new Error("Upload failed. Preset not ready.");
}

const prevOpenConversation = openConversation;
openConversation = function(type, id, name){
  prevOpenConversation(type, id, name);
  const input = document.getElementById("chat-input");
  const attach = document.createElement("label");
  attach.innerHTML = "📎";
  attach.style.cssText = "font-size:22px;cursor:pointer;padding:6px";
  attach.innerHTML += `<input type="file" accept="image/*,video/*,audio/*" style="display:none"
    onchange="sendChatMedia(this.files[0])">`;
  input.parentNode.insertBefore(attach, input);
};
async function sendChatMedia(file){
  if (!file || !activeChat) return;
  const box = document.getElementById("chat-messages");
  box.innerHTML += `<p class="message">Uploading ${esc(file.name)}...</p>`;
  box.scrollTop = box.scrollHeight;
  try {
    const up = await uploadToCloudinary(file);
    const kind = up.resource_type === "video"
      ? (file.type.startsWith("audio") ? "audio" : "video") : "image";
    const payload = "[media]" + kind + "|" + up.secure_url;
    if (activeChat.type === "dm"){
      await supabaseClient.from("direct_messages").insert({
        sender_id: currentMember.id, receiver_id: activeChat.id,
        sender_name: currentMember.full_name, body: payload
      });
    } else {
      await supabaseClient.from("chat_messages").insert({
        member_id: currentMember.id, sender_name: currentMember.full_name, body: payload
      });
    }
    loadChatMessages();
  } catch(e){
    alert(e.message);
    loadChatMessages();
  }
}
const prevLoadChatMessages = loadChatMessages;
loadChatMessages = async function(){
  await prevLoadChatMessages();
  const box = document.getElementById("chat-messages");
  if (!box) return;
  box.querySelectorAll("div").forEach(function(el){
    if (el.children.length) return;
    const t = el.textContent;
    if (!t.includes("[media]")) return;
    const match = t.match(/\[media\](image|video|audio)\|(\S+)/);
    if (!match) return;
    const kind = match[1], url = match[2];
    if (kind === "image")
      el.innerHTML = `<img src="${url}" style="width:100%;max-width:260px;border-radius:12px;display:block">`;
    if (kind === "video")
      el.innerHTML = `<video src="${url}" controls style="width:100%;max-width:260px;border-radius:12px;display:block"></video>`;
    if (kind === "audio")
      el.innerHTML = `<audio src="${url}" controls style="width:230px;display:block"></audio>`;
  });
};
// ===== Supabase Storage Upload (replaces Cloudinary) =====
async function compressImage(file){
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", 0.8));
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
uploadToCloudinary = async function(file){
  if (file.type.startsWith("video/") && file.size > 25 * 1024 * 1024)
    throw new Error("Video too big. Max 25MB for now.");
  const ready = await compressImage(file);
  const ext = (ready.name.split(".").pop() || "bin").toLowerCase();
  const path = Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
  const { error } = await supabaseClient.storage
    .from("tyagog-media").upload(path, ready, { contentType: ready.type });
  if (error) throw new Error(error.message);
  const { data } = supabaseClient.storage.from("tyagog-media").getPublicUrl(path);
  return {
    secure_url: data.publicUrl,
    resource_type: ready.type.startsWith("image/") ? "image" : "video"
  };
};
// ===== Media Render Fix =====
const prevLoadChatMessages2 = loadChatMessages;
loadChatMessages = async function(){
  await prevLoadChatMessages2();
  const box = document.getElementById("chat-messages");
  if (!box) return;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const hits = [];
  while (walker.nextNode()){
    if (walker.currentNode.textContent.includes("[media]"))
      hits.push(walker.currentNode);
  }
  hits.forEach(function(node){
    const match = node.textContent.match(/\[media\](image|video|audio)\|(\S+)/);
    if (!match) return;
    const kind = match[1], url = match[2];
    let el;
    if (kind === "image"){
      el = document.createElement("img");
      el.src = url;
      el.style.cssText = "width:100%;max-width:260px;border-radius:12px;display:block";
      el.onclick = function(){ window.open(url, "_blank"); };
    } else if (kind === "video"){
      el = document.createElement("video");
      el.src = url; el.controls = true;
      el.style.cssText = "width:100%;max-width:260px;border-radius:12px;display:block";
    } else {
      el = document.createElement("audio");
      el.src = url; el.controls = true;
      el.style.cssText = "width:230px;display:block";
    }
    node.parentNode.replaceChild(el, node);
  });
};
// ===== Hide Blogger Panel Button (Admin only) =====
setInterval(function(){
  const text = document.body.innerText || "";
  const isAdmin = text.includes("Financials") && text.includes("Growth");
  if (!isAdmin) return;

  document.querySelectorAll("button, a").forEach(function(el){
    if (el.textContent.toUpperCase().includes("BLOGGER PANEL")){
      el.style.display = "none";
    }
  });
}, 500);
// ===== Members Page (Card Grid) =====
const DEPT_COLORS = {SIN:"#e879a6",DRA:"#f59e0b",KEY:"#38bdf8",DRM:"#a78bfa",CON:"#34d399"};
let membersPageData = [];

async function openMembersPage(){
  let page = document.getElementById("members-page");
  if (!page){
    page = document.createElement("div");
    page.id = "members-page";
    page.style.cssText = "position:fixed;inset:0;z-index:999;background:#080d18;overflow-y:auto;padding:20px 16px 90px";
    document.body.appendChild(page);
  }
  page.style.display = "block";
  page.innerHTML = "<p style='text-align:center;color:#dbe4f3;padding:40px'>Loading members...</p>";

  const { data, error } = await supabaseClient.from("members")
    .select("*").eq("status","active").order("full_name");
  if (error){ page.innerHTML = "<p style='color:#ff9aa2;text-align:center;padding:40px'>" + esc(error.message) + "</p>"; return; }
  membersPageData = data;
  renderMembersPage("");
}

function renderMembersPage(q){
  const page = document.getElementById("members-page");
  const isMD = currentMember && (currentMember.role === "md" ||
    (currentMember.positions || []).includes("MD"));
  const list = membersPageData.filter(function(m){
    return !q || m.full_name.toLowerCase().includes(q) ||
      (m.department_code || "").toLowerCase().includes(q);
  });

  page.innerHTML =
    "<div style='display:flex;justify-content:space-between;align-items:center;max-width:900px;margin:auto'>" +
      "<h2 style='font-family:Cinzel,serif;font-size:22px'>Members</h2>" +
      "<button onclick=\"document.getElementById('members-page').style.display='none'\" " +
      "style='width:auto;margin:0;padding:10px 18px'>Close</button></div>" +
    "<input placeholder='Search name or department...' oninput='renderMembersPage(this.value.trim().toLowerCase())' " +
    "style='max-width:900px;display:block;margin:16px auto;padding:14px;border-radius:999px;border:1px solid rgba(212,175,55,.4);background:#172943;color:#fff;width:100%;font-size:15px'>" +
    "<div style='display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;max-width:900px;margin:auto'>" +
    list.map(function(m){
      const color = DEPT_COLORS[m.department_code] || "#d4af37";
      const pic = m.avatar_url
        ? "<img src='" + m.avatar_url + "' style='width:84px;height:84px;border-radius:50%;object-fit:cover;border:3px solid " + color + "'>"
        : "<div style='width:84px;height:84px;border-radius:50%;margin:auto;display:flex;align-items:center;justify-content:center;font-family:Cinzel,serif;font-size:32px;color:" + color + ";border:3px solid " + color + ";background:#111d32'>" + esc(m.full_name.charAt(0)) + "</div>";
      const role = (m.positions && m.positions.length) ? m.positions.join(", ") : m.classification;
      const extra = isMD
        ? "<div style='font-size:12px;color:#8fa3c8;line-height:1.7;margin-top:8px'>" +
          esc(m.member_code) + "<br>" + esc(m.gender) + " | " + esc(m.address) +
          "<br>Joined: " + esc(m.date_joined) + "</div>"
        : "";
      return "<div style='background:#111d32;border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:20px 12px;text-align:center'>" +
        pic +
        "<div style='font-weight:800;margin-top:12px;font-size:15px'>" + esc(m.full_name) + "</div>" +
        "<div style='font-size:12px;color:#dbe4f3;margin-top:2px'>" + esc(role) + "</div>" +
        "<span style='display:inline-block;margin-top:8px;padding:3px 12px;border-radius:999px;font-size:11px;font-weight:800;background:" + color + "22;color:" + color + "'>" + esc(m.department_code) + "</span>" +
        "<div style='font-size:12px;color:#8fa3c8;line-height:1.7;margin-top:10px;word-break:break-all'>" +
          esc(m.email) + "<br>" + esc(m.phone) + "</div>" + extra +
        (currentMember && m.id !== currentMember.id
          ? "<button onclick=\"messageMember('" + m.id + "')\" style='margin-top:14px;padding:11px;font-size:12px'>💬 Message</button>"
          : "<div style='margin-top:14px;font-size:12px;color:#d4af37;font-weight:800'>THIS IS YOU</div>") +
        "</div>";
    }).join("") + "</div>";
}

function messageMember(id){
  document.getElementById("members-page").style.display = "none";
  if (typeof openPrivateChat === "function") return openPrivateChat(id);
  if (typeof startPrivateChat === "function") return startPrivateChat(id);
  if (typeof openChatWith === "function") return openChatWith(id);
  window.pendingChatMemberId = id;
  if (typeof showPanel === "function") showPanel("chat");
}

// Hijack the Members icon in the sidebar
document.addEventListener("click", function(e){
  const el = e.target.closest("button, a, div, li");
  if (!el) return;
  const t = el.textContent.replace(/\s+/g, " ").trim();
  if (/^(👥\s*)?Members$/.test(t) && currentMember){
    e.preventDefault(); e.stopPropagation();
    openMembersPage();
  }
}, true);
// ===== TYAGOG Stats Dashboard (Rings + Charts) =====
async function safeRows(table){
  try {
    const { data, error } = await supabaseClient.from(table).select("*");
    return error ? [] : (data || []);
  } catch(e){ return []; }
}
function sumBy(rows, fields){
  return rows.reduce(function(total, r){
    for (const f of fields){
      if (r[f] != null && !isNaN(Number(r[f]))) return total + Number(r[f]);
    }
    return total;
  }, 0);
}
function ring(pct, label, sub, color){
  pct = Math.max(0, Math.min(100, Math.round(pct || 0)));
  const c = 2 * Math.PI * 34;
  return "<div style='text-align:center;min-width:0'>" +
    "<svg width='92' height='92' viewBox='0 0 92 92' style='max-width:100%'>" +
    "<circle cx='46' cy='46' r='34' fill='none' stroke='#26365c' stroke-width='10'/>" +
    "<circle cx='46' cy='46' r='34' fill='none' stroke='" + color + "' stroke-width='10' " +
    "stroke-linecap='round' stroke-dasharray='" + c + "' stroke-dashoffset='" + (c - c * pct / 100) + "' " +
    "transform='rotate(-90 46 46)'/>" +
    "<text x='46' y='52' text-anchor='middle' fill='#fff' font-size='19' font-weight='800'>" + pct + "%</text></svg>" +
    "<div style='font-size:13px;font-weight:700;overflow-wrap:break-word'>" + label + "</div>" +
    "<div style='font-size:11px;color:#8fa3c8;overflow-wrap:break-word'>" + sub + "</div></div>";
}
function statBox(value, label){
  return "<div style='background:#0d1730;border:1px solid #26365c;border-radius:16px;padding:16px 10px;min-width:0;overflow:hidden'>" +
    "<div style='font-size:clamp(19px,5.5vw,28px);font-weight:800;overflow-wrap:break-word'>" + value + "</div>" +
    "<div style='font-size:12px;color:#aebdd6;line-height:1.5;overflow-wrap:break-word'>" + label + "</div></div>";
}
function barRow(name, pct, text, color){
  return "<div style='margin:10px 0;min-width:0'>" +
    "<div style='display:flex;justify-content:space-between;gap:8px;font-size:13px'>" +
    "<span style='overflow-wrap:break-word'>" + esc(name) + "</span><span>" + text + "</span></div>" +
    "<div style='height:9px;background:#26365c;border-radius:99px;margin-top:5px;overflow:hidden'>" +
    "<div style='height:100%;width:" + Math.max(0, Math.min(100, pct)) + "%;background:" + color + ";border-radius:99px'></div></div></div>";
}
function section(title, inner, details){
  return "<details style='background:#111d32;border:1px solid rgba(212,175,55,.35);border-radius:20px;padding:18px 14px;margin-bottom:16px;box-sizing:border-box;max-width:100%'>" +
    "<summary style='font-family:Cinzel,serif;font-size:17px;color:#ebd58a;cursor:pointer'>" + title + "</summary>" +
    "<div style='margin-top:16px'>" + inner + "</div>" +
    (details ? "<div style='margin-top:14px;border-top:1px solid #26365c;padding-top:12px;font-size:13px;color:#dbe4f3;line-height:1.8'>" + details + "</div>" : "") +
    "</details>";
}
const grid2 = "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px";

let statsBuilding = false;
async function buildStats(){
    if (!currentMember || statsBuilding || document.getElementById("tyagog-stats")) return;
  statsBuilding = true;

  // Find ONLY the old stats card: smallest box containing both labels, not Welcome
  let oldCard = null;
  document.querySelectorAll("div, section").forEach(function(el){
    const t = el.textContent || "";
    if (t.includes("Active Members") && t.includes("Collected") &&
        t.includes("This Month") && !t.includes("WELCOME")){
      if (!oldCard || t.length < oldCard.textContent.length) oldCard = el;
    }
  });
  if (!oldCard) return;

  const pos = currentMember.positions || [];
  const isMD = currentMember.role === "md" || pos.includes("MD");
  const mine = function(rows){
    return isMD ? rows : rows.filter(function(r){
      return r.member_id === currentMember.id || r.member_code === currentMember.member_code;
    });
  };

  const members = await safeRows("members");
  const payments = mine(await safeRows("payments"));
  const debts = mine(await safeRows("debts"));
  const meetings = await safeRows("meetings");
  const attendance = await safeRows("attendance");
  const content = await safeRows("content");
  const budgets = await safeRows("budgets");
  const permissions = mine(await safeRows("permissions"));
  const events = await safeRows("events");

  const collected = sumBy(payments.filter(function(p){
    return !p.status || ["approved","paid","confirmed"].includes(String(p.status).toLowerCase());
  }), ["amount","amount_paid","paid"]);
  const owed = debts.reduce(function(t, d){
    if (d.balance != null) return t + Number(d.balance);
    return t + Math.max(0, Number(d.amount || 0) - Number(d.paid_amount || d.amount_paid || 0));
  }, 0);
  const budgetTarget = sumBy(budgets, ["target","target_amount","amount"]);
  const budgetRaised = sumBy(budgets, ["raised","raised_amount","amount_raised"]);
  const clearedPct = (collected + owed) ? collected / (collected + owed) * 100 : 0;

  const myAttendance = mine(attendance);
  const present = myAttendance.filter(function(a){
    return a.present === true || String(a.status || "").toLowerCase() === "present";
  }).length;
  const attendancePct = meetings.length ? present / meetings.length * 100 : 0;

  // Attendance ranking (MD / GS)
  const counts = {};
  attendance.forEach(function(a){
    if (a.present === true || String(a.status || "").toLowerCase() === "present")
      counts[a.member_id] = (counts[a.member_id] || 0) + 1;
  });
  const ranking = members.map(function(m){
    return { name: m.full_name, n: counts[m.id] || 0 };
  }).sort(function(a,b){ return b.n - a.n; }).slice(0, 8);
  const rankHtml = ranking.map(function(r){
    return barRow(r.name, meetings.length ? r.n / meetings.length * 100 : 0,
      r.n + "/" + meetings.length, "#d4af37");
  }).join("") || "No attendance records yet.";

  const byCat = function(cats){
    return content.filter(function(c){
      return cats.includes(String(c.category || "").toLowerCase());
    }).length;
  };
  const perm = function(s){
    return permissions.filter(function(p){
      return String(p.status || "").toLowerCase() === s;
    }).length;
  };
  const ev = function(words){
    return events.filter(function(e){
      return words.includes(String(e.status || "").toLowerCase());
    }).length;
  };
  const turnUps = sumBy(events, ["turn_up","turnup","turn_ups","attendance_count"]);

  const showFin = isMD || pos.includes("FA") || (!pos.length);
  const showData = isMD || pos.includes("GS") || (!pos.length);
  const showEvents = isMD || pos.includes("PFC") || (!pos.length);
  const showSpirit = isMD || pos.includes("SAC") || (!pos.length);
  const naira = function(n){ return "₦" + Number(n || 0).toLocaleString(); };

  let html = "";
  if (showFin) html += section("💰 Financials",
    "<div style='" + grid2 + "'>" +
      ring(clearedPct, "Debts Cleared", naira(collected) + " of " + naira(collected + owed), "#d4af37") +
      ring(budgetTarget ? budgetRaised / budgetTarget * 100 : 0, "Budget Raised",
        naira(budgetRaised) + " of " + naira(budgetTarget), "#34d399") +
    "</div><div style='" + grid2 + ";margin-top:12px'>" +
      statBox(naira(collected), isMD || pos.includes("FA") ? "Total Collected From Everyone" : "Total You Have Paid") +
      statBox(naira(owed), isMD || pos.includes("FA") ? "Total Owed By Everyone" : "Total You Owe") +
    "</div>",
    budgets.length ? budgets.map(function(b){
      return esc(b.title || b.name || "Budget") + ": " + naira(b.raised || b.raised_amount || 0) +
        " / " + naira(b.target || b.target_amount || 0);
    }).join("<br>") : "No budget set yet.");

  if (showData) html += section("📊 Data",
    "<div style='" + grid2 + "'>" +
      statBox(meetings.length, "Meetings Held So Far") +
      ring(attendancePct, isMD || pos.includes("GS") ? "Your Attendance" : "My Attendance",
        present + " of " + meetings.length + " meetings", "#38bdf8") +
    "</div><div style='" + grid2 + ";margin-top:12px'>" +
      statBox(permissions.length, "Permissions Sought") +
      statBox(perm("approved") + " ✓ / " + perm("rejected") + " ✗", "Approved / Rejected") +
      statBox(byCat(["minutes","meeting-minutes"]), "Meeting Minutes Written") +
      statBox(byCat(["constitution"]), "Constitution Updates") +
    "</div>",
    "<strong>Attendance Ranking</strong>" + rankHtml);

  if (showEvents) html += section("📅 Events",
    "<div style='" + grid2 + "'>" +
      statBox(events.length, "Major Programmes Planned") +
      statBox(ev(["in-transit","in transit","ongoing","active"]), "Programmes In Transit") +
      statBox(turnUps, "Total Turn-Ups") +
      statBox(ev(["completed","done","held"]), "Programmes Completed") +
    "</div>",
    events.length ? events.map(function(e){
      return esc(e.title || e.name || "Programme") + " — " + esc(e.status || "planned");
    }).join("<br>") : "No programmes recorded yet.");

  if (showSpirit) html += section("🙏 Spiritual Affairs",
    "<div style='" + grid2 + "'>" +
      statBox(byCat(["prayer","prayer-meeting","prayer-meetings"]), "Prayer Meetings Held") +
      statBox(byCat(["devotional","devotionals","verse","verses","bible-verse"]), "Verses & Devotionals Uploaded") +
      statBox(byCat(["testimony","testimonies"]), "Testimonies Recorded") +
      statBox(members.filter(function(m){ return m.status === "active"; }).length, "Active Members Of The House") +
    "</div>", "");

  const wrap = document.createElement("div");
  wrap.id = "tyagog-stats";
  wrap.style.cssText = "box-sizing:border-box;max-width:100%;overflow:hidden";
  wrap.innerHTML = html;
  oldCard.style.display = "none";
  oldCard.parentNode.insertBefore(wrap, oldCard);
}
setInterval(buildStats, 1200);
// ===== Stats Padlock Reset =====
setInterval(function(){
  if (!document.getElementById("tyagog-stats")) statsBuilding = false;
}, 2000);
// ===== Stats Cleanup: Dedupe + Open Rings + Sidebar Handle =====
setInterval(function(){
  // 1. Keep only ONE stats block (the last one, below Welcome)
  const blocks = document.querySelectorAll("#tyagog-stats");
  blocks.forEach(function(b, i){
    if (i < blocks.length - 1) b.remove();
  });

  // 2. Force rings/charts open, no dropdown clicking
  document.querySelectorAll("#tyagog-stats details").forEach(function(d){
    d.open = true;
    const s = d.querySelector("summary");
    if (s) s.style.listStyle = "none";
  });

  // 3. Gold handle on the divider
  if (document.getElementById("sidebar-handle")) return;
  let sidebar = null;
  document.querySelectorAll("div, aside, nav").forEach(function(el){
    const t = el.textContent || "";
    if (t.includes("TYAGOG") && t.includes("Dashboard") &&
        t.includes("Gallery") && t.includes("Profile") && !t.includes("WELCOME")){
      if (!sidebar || t.length < sidebar.textContent.length) sidebar = el;
    }
  });
  if (!sidebar) return;

  const handle = document.createElement("div");
  handle.id = "sidebar-handle";
  handle.style.cssText = "position:fixed;top:55%;z-index:1000;width:26px;height:64px;" +
    "background:#d4af37;color:#080d18;border-radius:0 14px 14px 0;display:flex;" +
    "align-items:center;justify-content:center;font-size:20px;font-weight:800;" +
    "cursor:ew-resize;touch-action:none;box-shadow:2px 0 10px rgba(0,0,0,.5)";
  document.body.appendChild(handle);

  function place(){
    const hidden = sidebar.style.display === "none";
    handle.style.left = hidden ? "0" : sidebar.getBoundingClientRect().right + "px";
    handle.textContent = hidden ? "›" : "‹";
  }
  function setSidebar(show){
    sidebar.style.display = show ? "" : "none";
    place();
  }
  place();

  let startX = null, moved = false;
  handle.addEventListener("pointerdown", function(e){
    startX = e.clientX; moved = false;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", function(e){
    if (startX === null) return;
    if (Math.abs(e.clientX - startX) > 30) moved = true;
    if (e.clientX < startX - 40) setSidebar(false);
    if (e.clientX > startX + 40) setSidebar(true);
  });
  handle.addEventListener("pointerup", function(){
    if (!moved) setSidebar(sidebar.style.display === "none");
    startX = null;
  });
}, 700);
// ===== Blue Icons + Content Stretch Fix =====
const BLUE_ICONS = {
  "Financials": "<svg width='20' height='20' viewBox='0 0 24 24' fill='#38bdf8' style='vertical-align:-3px'><path d='M21 7H5a1 1 0 0 1 0-2h14V3H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1zm-4 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4z'/></svg>",
  "Data": "<svg width='20' height='20' viewBox='0 0 24 24' fill='#38bdf8' style='vertical-align:-3px'><path d='M5 20h3V10H5v10zm5.5 0h3V4h-3v16zM16 20h3v-7h-3v7z'/></svg>",
  "Events": "<svg width='20' height='20' viewBox='0 0 24 24' fill='#38bdf8' style='vertical-align:-3px'><path d='M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zM5 8V6h14v2H5z'/></svg>",
  "Spiritual": "<svg width='20' height='20' viewBox='0 0 24 24' fill='#38bdf8' style='vertical-align:-3px'><path d='M12 2a7 7 0 0 0-7 7c0 2.4 1.2 4.2 2.6 5.6L12 22l4.4-7.4C17.8 13.2 19 11.4 19 9a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z'/></svg>"
};

setInterval(function(){
  // 1. Swap emoji headings for blue icons
  document.querySelectorAll("#tyagog-stats summary, #tyagog-stats div").forEach(function(el){
    if (el.children.length > 0) return;
    const t = el.textContent.trim();
    for (const key in BLUE_ICONS){
      if (t.endsWith(key) && t.length < key.length + 4 && !el.dataset.iconDone){
        el.dataset.iconDone = "1";
        el.innerHTML = BLUE_ICONS[key] + " " + t.replace(/^[^\w]+/, "");
      }
    }
  });

  // 2. Stretch content when sidebar is collapsed, restore when back
  let sidebar = null;
  document.querySelectorAll("div, aside, nav").forEach(function(el){
    const t = el.textContent || "";
    if (t.includes("TYAGOG") && t.includes("Dashboard") &&
        t.includes("Gallery") && t.includes("Profile") && !t.includes("WELCOME")){
      if (!sidebar || t.length < sidebar.textContent.length) sidebar = el;
    }
  });
  const stats = document.getElementById("tyagog-stats");
  if (!sidebar || !stats) return;
  const collapsed = sidebar.style.display === "none";

  let node = stats;
  while (node && node !== document.body){
    if (collapsed){
      if (!node.dataset.origStyle) node.dataset.origStyle = node.getAttribute("style") || "";
      node.style.marginLeft = "0";
      node.style.width = "100%";
      node.style.maxWidth = "100%";
      node.style.boxSizing = "border-box";
    } else if (node.dataset.origStyle !== undefined){
      node.setAttribute("style", node.dataset.origStyle);
      delete node.dataset.origStyle;
    }
    node = node.parentElement;
  }
}, 700);
// ===== Layout Balance Fix =====
setInterval(function(){
  let sidebar = null;
  document.querySelectorAll("div, aside, nav").forEach(function(el){
    const t = el.textContent || "";
    if (t.includes("TYAGOG") && t.includes("Dashboard") &&
        t.includes("Gallery") && t.includes("Profile") && !t.includes("WELCOME")){
      if (!sidebar || t.length < sidebar.textContent.length) sidebar = el;
    }
  });
  if (!sidebar) return;
  const collapsed = sidebar.style.display === "none";

  // The layout holding sidebar + content: collapse its columns too
  const layout = sidebar.parentElement;
  if (layout){
    if (collapsed){
      if (!layout.dataset.savedCols)
        layout.dataset.savedCols = layout.style.gridTemplateColumns || "none";
      layout.style.gridTemplateColumns = "minmax(0,1fr)";
    } else if (layout.dataset.savedCols){
      layout.style.gridTemplateColumns =
        layout.dataset.savedCols === "none" ? "" : layout.dataset.savedCols;
      delete layout.dataset.savedCols;
    }
  }

  // Stretch every ancestor of the stats to full width when collapsed
  const stats = document.getElementById("tyagog-stats");
  if (stats && collapsed){
    let node = stats;
    while (node && node !== document.body){
      node.style.width = "100%";
      node.style.maxWidth = "100%";
      node.style.marginLeft = "0";
      node.style.marginRight = "0";
      node.style.flex = "1 1 auto";
      node.style.gridColumn = "1 / -1";
      node.style.boxSizing = "border-box";
      node = node.parentElement;
    }
    document.body.style.paddingLeft = "14px";
    document.body.style.paddingRight = "14px";
  }
}, 500);
// ===== Final Cleanup: No Handle, No Old Card =====
setInterval(function(){
  // 1. Remove the collapse handle, sidebar always visible
  const handle = document.getElementById("sidebar-handle");
  if (handle) handle.remove();

  let sidebar = null;
  document.querySelectorAll("div, aside, nav").forEach(function(el){
    const t = el.textContent || "";
    if (t.includes("TYAGOG") && t.includes("Dashboard") &&
        t.includes("Gallery") && t.includes("Profile") && !t.includes("WELCOME")){
      if (!sidebar || t.length < sidebar.textContent.length) sidebar = el;
    }
  });
  if (sidebar){
    sidebar.style.display = "";
    const layout = sidebar.parentElement;
    if (layout && layout.dataset.savedCols){
      layout.style.gridTemplateColumns =
        layout.dataset.savedCols === "none" ? "" : layout.dataset.savedCols;
      delete layout.dataset.savedCols;
    }
  }

  // 2. Undo the stretching from the balance fix
  const stats = document.getElementById("tyagog-stats");
  if (stats){
    let node = stats;
    while (node && node !== document.body){
      node.style.width = "";
      node.style.maxWidth = "";
      node.style.marginLeft = "";
      node.style.marginRight = "";
      node.style.flex = "";
      node.style.gridColumn = "";
      node = node.parentElement;
    }
  }
  document.body.style.paddingLeft = "";
  document.body.style.paddingRight = "";

  // 3. Hide the old ₦200 card for good
  let oldCard = null;
  document.querySelectorAll("div, section").forEach(function(el){
    if (el.id === "tyagog-stats" || el.closest("#tyagog-stats")) return;
    const t = el.textContent || "";
    if (t.includes("Active Members") && t.includes("Collected") &&
        t.includes("This Month") && !t.includes("FINANCIALS") &&
        !t.includes("WELCOME")){
      if (!oldCard || t.length < oldCard.textContent.length) oldCard = el;
    }
  });
  if (oldCard) oldCard.style.display = "none";
}, 500);
// ===== Instant Cleanup Watcher =====
(function(){
  const blueIcon = "<svg width='20' height='20' viewBox='0 0 24 24' fill='#38bdf8' style='vertical-align:-3px;margin-right:6px'><path d='M12 2l2.4 6.2L21 9l-5 4.4L17.5 20 12 16.7 6.5 20 8 13.4 3 9l6.6-.8z'/></svg>";

  function clean(){
    // Kill handle instantly, every time it tries to appear
    document.querySelectorAll("#sidebar-handle").forEach(function(h){ h.remove(); });

    // Replace ANY emoji in stats headings with blue icon
    document.querySelectorAll("#tyagog-stats summary, #tyagog-stats div").forEach(function(el){
      if (el.children.length > 0) return;
      const t = el.textContent.trim();
      if (/^(💰|📊|📅|🙏|🙏🏽|🙏🏿)/.test(t) || t.includes("SPIRITUAL")){
        if (el.dataset.iconDone) return;
        el.dataset.iconDone = "1";
        el.innerHTML = blueIcon + t.replace(/^[^\w]+/, "").trim();
      }
    });

    // Stop words breaking like "Programm es"
    document.querySelectorAll("#tyagog-stats *").forEach(function(el){
      el.style.overflowWrap = "normal";
      el.style.wordBreak = "normal";
      el.style.hyphens = "none";
    });

    // Hide old card instantly
    document.querySelectorAll("div, section").forEach(function(el){
      if (el.id === "tyagog-stats" || el.closest("#tyagog-stats")) return;
      const t = el.textContent || "";
      if (t.includes("Active Members") && t.includes("Collected") &&
          t.includes("This Month") && !t.includes("FINANCIALS") &&
          !t.includes("WELCOME") && el.children.length <= 6){
        el.style.display = "none";
      }
    });
  }

  new MutationObserver(clean).observe(document.body, {childList:true, subtree:true});
  clean();
})();
// ===== Rescue: Force Dashboard Content Visible =====
setInterval(function(){
  // Find the Welcome heading
  let welcome = null;
  document.querySelectorAll("h1, h2, h3, div, p").forEach(function(el){
    if (el.children.length === 0 &&
        el.textContent.trim().toUpperCase().startsWith("WELCOME")){
      welcome = el;
    }
  });
  if (!welcome) return;

  // Force Welcome and every container holding it to show
  let node = welcome;
  while (node && node !== document.body){
    node.style.setProperty("display", "block", "important");
    node.style.setProperty("visibility", "visible", "important");
    node.style.setProperty("opacity", "1", "important");
    node = node.parentElement;
  }

  // Same for our stats block
  const stats = document.getElementById("tyagog-stats");
  if (stats){
    stats.style.setProperty("display", "block", "important");
    stats.style.setProperty("visibility", "visible", "important");
    stats.style.setProperty("opacity", "1", "important");
  }
}, 150);
// ===== Stabilizer: One Controller, Proper Icons =====
for (let i = 1; i < 10000; i++){ clearInterval(i); }

const SECTION_ICONS = {
  "FINANCIALS": "M21 7H5a2 2 0 0 1 0-4h14v4 M3 5v14a2 2 0 0 0 2 2h16v-10H5a2 2 0 0 1-2-2",
  "DATA": "M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
  "EVENTS": "M5 5h14v16H5z M5 10h14 M9 3v4 M15 3v4",
  "SPIRITUAL": "M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z M12 3v18"
};
function blueIcon(path){
  return "<svg width='20' height='20' viewBox='0 0 24 24' fill='none' " +
    "stroke='#38bdf8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' " +
    "style='vertical-align:-3px;margin-right:8px'><path d='" + path + "'/></svg>";
}

setInterval(function(){
  // Keep one stats block
  const blocks = document.querySelectorAll("#tyagog-stats");
  blocks.forEach(function(b, i){ if (i < blocks.length - 1) b.remove(); });
  const stats = document.getElementById("tyagog-stats");
  if (stats){
    stats.style.display = "block";
    stats.querySelectorAll("details").forEach(function(d){ d.open = true; });

    // Proper blue icon per section, replace star/emoji
    stats.querySelectorAll("summary, div").forEach(function(el){
      const t = el.textContent.trim().toUpperCase();
      for (const name in SECTION_ICONS){
        if (t === name || t.endsWith(name) && t.length < name.length + 4){
          if (!el.dataset.iconDone){
            el.dataset.iconDone = "1";
            el.innerHTML = blueIcon(SECTION_ICONS[name]) + name;
          }
        }
      }
    });
  }

  // Hide ONLY the small old ₦200 card, never a big container
  document.querySelectorAll("div, section").forEach(function(el){
    if (el.closest("#tyagog-stats")) return;
    const t = el.textContent || "";
    if (t.includes("Collected") && t.includes("This Month") &&
        t.includes("Active Members") && t.length < 300){
      el.style.display = "none";
    }
  });

  // No gold handle
  const handle = document.getElementById("sidebar-handle");
  if (handle) handle.style.display = "none";
}, 1000);
// ===== Restore Right Side =====
setInterval(function(){
  // Unhide everything except the gold handle
  document.querySelectorAll("div, section, main, article").forEach(function(el){
    if (el.id === "sidebar-handle") return;
    if (el.style.display === "none" && el.textContent.includes("WELCOME")){
      el.style.setProperty("display", "block", "important");
    }
    if (el.style.visibility === "hidden" && el.textContent.includes("WELCOME")){
      el.style.setProperty("visibility", "visible", "important");
    }
    if (el.style.opacity === "0" && el.textContent.includes("WELCOME")){
      el.style.setProperty("opacity", "1", "important");
    }
  });

  // If stats never built, build them now
  if (!document.getElementById("tyagog-stats") &&
      typeof buildStats === "function"){
    try { statsBuilding = false; } catch(e){}
    buildStats();
  }
  const stats = document.getElementById("tyagog-stats");
  if (stats) stats.style.setProperty("display", "block", "important");
}, 800);
// ===== Diagnostic =====
setTimeout(function(){
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;" +
    "background:#fff;color:#000;padding:14px;border-radius:12px;font-size:14px;line-height:1.7";
  const welcome = document.body.textContent.includes("WELCOME");
  const stats = !!document.getElementById("tyagog-stats");
  const member = (typeof currentMember !== "undefined" && currentMember)
    ? currentMember.full_name + " / " + currentMember.role : "NONE";
  box.textContent = "DIAGNOSTIC | Member: " + member +
    " | Welcome in page: " + welcome +
    " | Stats built: " + stats +
    " | Page text length: " + document.body.textContent.length;
  document.body.appendChild(box);
}, 3000);
// ===== Diagnostic 2 =====
setTimeout(function(){
  const text = document.body.textContent;
  const lower = text.toLowerCase();
  const i = lower.indexOf("welcome");
  const j = lower.indexOf("active members");
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;" +
    "background:#fff;color:#000;padding:14px;border-radius:12px;font-size:13px;line-height:1.6;word-break:break-word";
  box.textContent = "welcome at: " + i + " | active members at: " + j +
    " | around welcome: " + (i >= 0 ? text.slice(i, i + 120) : "NOT FOUND");
  document.body.appendChild(box);
}, 3000);
// ===== Diagnostic 3 =====
setTimeout(function(){
  let target = null;
  document.querySelectorAll("*").forEach(function(el){
    if (el.children.length === 0 &&
        el.textContent.includes("Welcome, Ndubisi")) target = el;
  });
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;" +
    "background:#fff;color:#000;padding:14px;border-radius:12px;font-size:12px;line-height:1.6;word-break:break-word";
  if (!target){ box.textContent = "Welcome element not found"; }
  else {
    let lines = [], node = target, level = 0;
    while (node && node !== document.body && level < 6){
      const cs = getComputedStyle(node);
      const r = node.getBoundingClientRect();
      lines.push(level + ": " + node.tagName + "." + (node.className || "-") +
        " display=" + cs.display + " vis=" + cs.visibility +
        " opacity=" + cs.opacity + " h=" + Math.round(r.height) +
        " top=" + Math.round(r.top));
      node = node.parentElement; level++;
    }
    box.textContent = lines.join(" || ");
  }
  document.body.appendChild(box);
}, 3000);
// ===== Pull Content Up =====
setInterval(function(){
  let target = null;
  document.querySelectorAll("*").forEach(function(el){
    if (el.children.length === 0 &&
        el.textContent.includes("Welcome,")) target = el;
  });
  if (!target) return;

  let node = target;
  while (node && node !== document.body){
    node.style.marginTop = "0";
    node.style.paddingTop = "0";
    node.style.alignSelf = "flex-start";
    node.style.verticalAlign = "top";
    if (node.parentElement){
      node.parentElement.style.alignItems = "flex-start";
      node.parentElement.style.alignContent = "flex-start";
    }
    node = node.parentElement;
  }
}, 800);
