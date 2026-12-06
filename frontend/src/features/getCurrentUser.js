import api from "../../utils/axios"
const getCurrentUser=async ()=>{
    try{
     const {data}=await api.get("/api/me") 
     const user = Object.prototype.hasOwnProperty.call(data || {}, "user")
      ? data.user
      : data
     if (!user || user.userId === "anonymous" || user.userID === "anonymous") {
      return null
     }
     return user
    }catch(error){
     console.error("Failed to restore login session:", error)
     return null
        
    }
    }
export default getCurrentUser