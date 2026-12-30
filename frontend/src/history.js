function transaction(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("veleri-assistant", 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("chats", { keyPath: "id" });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("chats", mode);
        const request = action(tx.objectStore("chats"));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export const loadChats = () => transaction("readonly", (store) => store.getAll());
export const saveChat = (chat) => transaction("readwrite", (store) => store.put(chat));
export const deleteChat = (id) => transaction("readwrite", (store) => store.delete(id));

export function normalizeSearch(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}
