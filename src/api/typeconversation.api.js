import { apiFetch } from "./apiClient";

export const typeConversationApi = {
    create(data){
        return apiFetch('typeConvversation/create',{
            method : 'POST',
            body : data,
        })
    },
    update(data){
        return apiFetch('typeConversation/update',{
            method : 'POST',
            body : data,
        })
    }
}